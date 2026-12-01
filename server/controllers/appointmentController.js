const crypto = require("crypto");
const Appointment = require("../models/Appointment");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const { createNotification } = require("../services/notificationService");
const { recordAuditEvent } = require("../services/auditLogService");
const {
  getAppointmentConfig,
  isSlotAligned,
  saveAppointmentTransition,
} = require("../services/appointmentConflictService");
const { isValidObjectId } = require("../utils/idValidation");
const { buildAvailablePropertyFilter } = require("../utils/propertyAvailability");

const CLAIM_LEASE_MS = 5 * 60 * 1000;
const ACTIVE_STATUSES = [
  "pending",
  "accepted",
  "reschedule_requested",
  "confirmed",
];

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const validateBody = (body, allowedKeys) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new RequestError(400, "A valid JSON request body is required.");
  }
  const unexpectedKey = Object.keys(body).find(
    (key) => !allowedKeys.includes(key)
  );
  if (unexpectedKey) {
    throw new RequestError(400, `Unexpected request field: ${unexpectedKey}.`);
  }
};

const validateText = (value, field, maxLength, required = false) => {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") {
    throw new RequestError(400, `${field} must be text.`);
  }

  const text = value.trim();
  if (required && !text) {
    throw new RequestError(400, `${field} is required.`);
  }
  if (text.length > maxLength) {
    throw new RequestError(
      400,
      `${field} cannot exceed ${maxLength} characters.`
    );
  }
  return text;
};

const validateFutureDateTime = (value, field) => {
  if (
    typeof value !== "string" ||
    !/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
  ) {
    throw new RequestError(400, `${field} must include a timezone.`);
  }

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new RequestError(400, `${field} is invalid.`);
  }
  if (date.getTime() <= Date.now()) {
    throw new RequestError(400, `${field} must be in the future.`);
  }
  if (!isSlotAligned(date)) {
    throw new RequestError(
      400,
      `${field} must use a 15-minute time increment.`
    );
  }
  return date;
};

const validateStoredFutureDateTime = (date, field) => {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new RequestError(409, `${field} is no longer available.`);
  }
  if (date.getTime() <= Date.now()) {
    throw new RequestError(409, `${field} has already passed.`);
  }
  if (!isSlotAligned(date)) {
    throw new RequestError(409, `${field} is not a valid appointment time.`);
  }
};

const getAppointmentId = (id) => {
  if (!isValidObjectId(id)) {
    throw new RequestError(400, "Invalid appointment ID.");
  }
  return id;
};

const toPublicAppointment = (appointment) => {
  const result = appointment.toObject
    ? appointment.toObject()
    : { ...appointment };
  delete result.processingToken;
  delete result.processingAt;
  delete result.activeKey;
  delete result.reservedSlots;
  delete result.__v;
  return result;
};

const respondWithError = (res, error, context) => {
  if (error instanceof RequestError) {
    return res.status(error.status).json({ message: error.message });
  }
  if (error.name === "AppointmentConflictError") {
    return res.status(409).json({ message: error.message });
  }
  if (error.name === "VersionError") {
    return res.status(409).json({
      message: "This appointment changed while you were updating it. Refresh and try again.",
    });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: error.message });
  }

  console.error(`${context}:`, error);
  return res.status(500).json({
    message: "Unable to complete the appointment request.",
  });
};

const notifyParticipant = async ({
  appointment,
  recipient,
  sender,
  title,
  message,
}) => {
  try {
    await createNotification({
      recipient,
      sender,
      type: "APPOINTMENT_UPDATE",
      title,
      message: message.slice(0, 500),
      relatedAppointment: appointment._id,
      relatedProperty: appointment.property,
      targetUrl: `/appointments/${appointment._id}`,
    });
    return undefined;
  } catch (error) {
    console.error("Appointment notification error:", error);
    return "Appointment updated, but its notification could not be saved.";
  }
};

const combineWarnings = (...warnings) =>
  warnings.filter(Boolean).join(" ");

const claimAppointment = async ({
  id,
  ownerField,
  ownerId,
  allowedStatuses,
}) => {
  const token = crypto.randomBytes(18).toString("hex");
  const now = new Date();
  const staleBefore = new Date(now.getTime() - CLAIM_LEASE_MS);
  const appointment = await Appointment.findOneAndUpdate(
    {
      _id: id,
      [ownerField]: ownerId,
      status: { $in: allowedStatuses },
      $or: [
        { processingToken: { $exists: false } },
        { processingToken: null },
        { processingAt: { $lt: staleBefore } },
      ],
    },
    { $set: { processingToken: token, processingAt: now } },
    { new: true }
  );

  if (appointment) return { appointment, token };

  const ownedAppointment = await Appointment.findOne({
    _id: id,
    [ownerField]: ownerId,
  }).select("status processingAt");
  if (!ownedAppointment) {
    throw new RequestError(404, "Appointment not found.");
  }

  if (
    ownedAppointment.processingAt &&
    ownedAppointment.processingAt.getTime() >= staleBefore.getTime()
  ) {
    throw new RequestError(
      409,
      "This appointment is being updated. Please refresh and try again."
    );
  }

  throw new RequestError(
    409,
    `This action is not available while the appointment is ${ownedAppointment.status.replaceAll("_", " ")}.`
  );
};

const releaseAppointmentClaim = async (id, token) => {
  try {
    await Appointment.updateOne(
      { _id: id, processingToken: token },
      { $unset: { processingToken: 1, processingAt: 1 } }
    );
  } catch (error) {
    console.error("Appointment claim cleanup error:", error);
  }
};

const withAppointmentClaim = async (options, handler) => {
  const { appointment, token } = await claimAppointment(options);
  try {
    return await handler(appointment, token);
  } finally {
    await releaseAppointmentClaim(appointment._id, token);
  }
};

const appendHistory = (appointment, status, actor, note = "") => {
  appointment.statusHistory.push({ status, actor, note });
};

const appointmentPopulate = (query, role) =>
  query
    .select("-processingToken -processingAt -activeKey -reservedSlots -__v")
    .populate({
      path: "property",
      select:
        "title price location propertyType roomType images landlord",
      populate: [
        { path: "images", select: "_id filename contentType size" },
        { path: "landlord", select: "name phone" },
      ],
    })
    .populate("landlord", "name phone")
    .populate("seeker", role === "landlord" ? "name email phone" : "name")
    .populate("inquiry", "_id status")
    .populate("statusHistory.actor", "name");

const createAppointment = async (req, res) => {
  try {
    const { propertyId } = req.params;
    if (!isValidObjectId(propertyId)) {
      throw new RequestError(400, "Invalid property ID.");
    }

    validateBody(req.body, [
      "preferredDateTime",
      "viewingType",
      "message",
      "inquiryId",
    ]);

    const preferredDateTime = validateFutureDateTime(
      req.body.preferredDateTime,
      "Preferred date and time"
    );
    if (!["in-person", "virtual"].includes(req.body.viewingType)) {
      throw new RequestError(400, "Choose a valid viewing type.");
    }
    const message = validateText(req.body.message, "Message", 1000);
    let inquiryId = null;
    if (req.body.inquiryId !== undefined && req.body.inquiryId !== null) {
      if (!isValidObjectId(req.body.inquiryId)) {
        throw new RequestError(400, "Invalid inquiry ID.");
      }
      inquiryId = req.body.inquiryId;
    }

    const property = await Property.findOne(
      buildAvailablePropertyFilter({ _id: propertyId })
    ).select("_id landlord title");
    if (!property) {
      throw new RequestError(404, "Property not found or no longer available.");
    }
    if (property.landlord.toString() === req.user._id.toString()) {
      throw new RequestError(403, "You cannot request a viewing for your own property.");
    }
    if (
      inquiryId &&
      !(await Inquiry.exists({
        _id: inquiryId,
        property: property._id,
        seeker: req.user._id,
        landlord: property.landlord,
      }))
    ) {
      throw new RequestError(404, "The related inquiry was not found.");
    }

    const activeKey = `${req.user._id}:${property._id}`;
    const appointment = await Appointment.create({
      property: property._id,
      seeker: req.user._id,
      landlord: property.landlord,
      inquiry: inquiryId,
      preferredDateTime,
      viewingType: req.body.viewingType,
      message,
      activeKey,
      statusHistory: [
        {
          status: "pending",
          actor: req.user._id,
          note: "Viewing requested.",
        },
      ],
    });

    await recordAuditEvent({
      actor: req.user._id,
      actorRole: req.user.role,
      action: "APPOINTMENT_REQUESTED",
      entityType: "Appointment",
      entityId: appointment._id,
      description: "Seeker requested a property viewing.",
      metadata: { status: "pending" },
    });

    const warning = await notifyParticipant({
      appointment,
      recipient: property.landlord,
      sender: req.user._id,
      title: "New viewing request",
      message: `${req.user.name} requested a property viewing.`,
    });

    res.status(201).json({
      message: "Viewing request sent.",
      appointment: toPublicAppointment(appointment),
      warning,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You already have an active viewing request for this property.",
      });
    }
    return respondWithError(res, error, "Create appointment error");
  }
};

const getMyAppointments = async (req, res) => {
  try {
    const appointments = await appointmentPopulate(
      Appointment.find({ seeker: req.user._id }),
      "seeker"
    ).sort({ createdAt: -1 });
    res.status(200).json({ appointments });
  } catch (error) {
    return respondWithError(res, error, "Seeker appointments error");
  }
};

const getReceivedAppointments = async (req, res) => {
  try {
    const appointments = await appointmentPopulate(
      Appointment.find({ landlord: req.user._id }),
      "landlord"
    ).sort({ createdAt: -1 });
    res.status(200).json({ appointments });
  } catch (error) {
    return respondWithError(res, error, "Landlord appointments error");
  }
};

const getAppointmentDetails = async (req, res) => {
  try {
    const id = getAppointmentId(req.params.id);
    const participantField =
      req.user.role === "landlord" ? "landlord" : "seeker";
    const appointment = await appointmentPopulate(
      Appointment.findOne({ _id: id, [participantField]: req.user._id }),
      req.user.role
    );

    if (!appointment) {
      throw new RequestError(404, "Appointment not found.");
    }

    res.status(200).json({ appointment });
  } catch (error) {
    return respondWithError(res, error, "Appointment details error");
  }
};

const isPropertyAvailable = async (appointment) =>
  Boolean(
    await Property.exists(
      buildAvailablePropertyFilter({
        _id: appointment.property,
        landlord: appointment.landlord,
      })
    )
  );

const respondToAppointment = async (req, res) => {
  try {
    const id = getAppointmentId(req.params.id);
    validateBody(req.body, [
      "action",
      "proposedDateTime",
      "declineReason",
      "landlordNote",
    ]);
    const action = req.body.action;
    if (!["accept", "decline", "propose"].includes(action)) {
      throw new RequestError(400, "Choose accept, decline, or propose.");
    }

    const allowedStatuses =
      action === "propose"
        ? ["pending", "accepted"]
        : ["pending"];

    await withAppointmentClaim(
      {
        id,
        ownerField: "landlord",
        ownerId: req.user._id,
        allowedStatuses,
      },
      async (appointment, token) => {
        if (action === "accept") {
          validateStoredFutureDateTime(
            appointment.preferredDateTime,
            "The requested viewing time"
          );
          if (!(await isPropertyAvailable(appointment))) {
            throw new RequestError(
              409,
              "This property is no longer available for viewings."
            );
          }

          appendHistory(
            appointment,
            "accepted",
            req.user._id,
            "Landlord accepted the requested viewing time."
          );
          const { appointment: updated, warning: slotWarning } =
            await saveAppointmentTransition({
              appointment,
              token,
              changes: {
                status: "accepted",
                confirmedDateTime: appointment.preferredDateTime,
                proposedDateTime: null,
                statusBeforeReschedule: null,
                respondedAt: new Date(),
                landlordNote: "",
              },
              reserveFor: [appointment.preferredDateTime],
            });
          await recordAuditEvent({
            actor: req.user._id,
            actorRole: req.user.role,
            action: "APPOINTMENT_ACCEPTED",
            entityType: "Appointment",
            entityId: updated._id,
            description: "Landlord accepted a viewing request.",
            metadata: { status: updated.status },
          });
          const notificationWarning = await notifyParticipant({
            appointment: updated,
            recipient: updated.seeker,
            sender: req.user._id,
            title: "Viewing request accepted",
            message: "The landlord accepted your requested viewing time.",
          });
          res.status(200).json({
            message: "Viewing request accepted.",
            appointment: toPublicAppointment(updated),
            warning: combineWarnings(slotWarning, notificationWarning) || undefined,
          });
          return;
        }

        if (action === "decline") {
          const declineReason = validateText(
            req.body.declineReason,
            "Decline reason",
            500,
            true
          );
          appendHistory(
            appointment,
            "declined",
            req.user._id,
            declineReason
          );
          const { appointment: updated, warning: slotWarning } =
            await saveAppointmentTransition({
              appointment,
              token,
              changes: {
                status: "declined",
                declineReason,
                respondedAt: new Date(),
                activeKey: undefined,
              },
            });
          await recordAuditEvent({
            actor: req.user._id,
            actorRole: req.user.role,
            action: "APPOINTMENT_DECLINED",
            entityType: "Appointment",
            entityId: updated._id,
            description: "Landlord declined a viewing request.",
            metadata: { status: updated.status },
          });
          const notificationWarning = await notifyParticipant({
            appointment: updated,
            recipient: updated.seeker,
            sender: req.user._id,
            title: "Viewing request declined",
            message: "The landlord declined your viewing request.",
          });
          res.status(200).json({
            message: "Viewing request declined.",
            appointment: toPublicAppointment(updated),
            warning: combineWarnings(slotWarning, notificationWarning) || undefined,
          });
          return;
        }

        const proposedDateTime = validateFutureDateTime(
          req.body.proposedDateTime,
          "Alternative date and time"
        );
        const landlordNote = validateText(
          req.body.landlordNote,
          "Landlord note",
          1000
        );
        if (!(await isPropertyAvailable(appointment))) {
          throw new RequestError(
            409,
            "This property is no longer available for viewings."
          );
        }

        const previousStatus = appointment.status;
        appendHistory(
          appointment,
          "reschedule_requested",
          req.user._id,
          landlordNote || "Landlord proposed an alternative viewing time."
        );
        const reserveFor = [];
        if (
          previousStatus === "accepted" &&
          appointment.confirmedDateTime &&
          appointment.confirmedDateTime > new Date()
        ) {
          reserveFor.push(appointment.confirmedDateTime);
        }
        reserveFor.push(proposedDateTime);
        const { appointment: updated, warning: slotWarning } =
          await saveAppointmentTransition({
            appointment,
            token,
            changes: {
              status: "reschedule_requested",
              statusBeforeReschedule: previousStatus,
              proposedDateTime,
              landlordNote,
              respondedAt: new Date(),
            },
            reserveFor,
          });
        await recordAuditEvent({
          actor: req.user._id,
          actorRole: req.user.role,
          action: "APPOINTMENT_ALTERNATIVE_PROPOSED",
          entityType: "Appointment",
          entityId: updated._id,
          description: "Landlord proposed an alternative viewing time.",
          metadata: { status: updated.status },
        });
        const notificationWarning = await notifyParticipant({
          appointment: updated,
          recipient: updated.seeker,
          sender: req.user._id,
          title: "Alternative viewing time proposed",
          message: "The landlord proposed an alternative viewing time.",
        });
        res.status(200).json({
          message: "Alternative viewing time sent to the seeker.",
          appointment: toPublicAppointment(updated),
          warning: combineWarnings(slotWarning, notificationWarning) || undefined,
        });
      }
    );
  } catch (error) {
    return respondWithError(res, error, "Respond to appointment error");
  }
};

const respondToAlternative = async (req, res) => {
  try {
    const id = getAppointmentId(req.params.id);
    validateBody(req.body, ["action"]);
    if (!["accept", "reject"].includes(req.body.action)) {
      throw new RequestError(400, "Choose accept or reject for the alternative time.");
    }

    await withAppointmentClaim(
      {
        id,
        ownerField: "seeker",
        ownerId: req.user._id,
        allowedStatuses: ["reschedule_requested"],
      },
      async (appointment, token) => {
        let changes;
        let reserveFor = [];
        let title;
        let message;
        if (req.body.action === "accept") {
          validateStoredFutureDateTime(
            appointment.proposedDateTime,
            "The alternative viewing time"
          );
          if (!(await isPropertyAvailable(appointment))) {
            throw new RequestError(
              409,
              "This property is no longer available for viewings."
            );
          }
          changes = {
            status: "confirmed",
            confirmedDateTime: appointment.proposedDateTime,
            proposedDateTime: null,
            statusBeforeReschedule: null,
          };
          reserveFor = [appointment.proposedDateTime];
          title = "Alternative viewing time accepted";
          message = "The seeker accepted your proposed viewing time.";
        } else {
          const previousStatus =
            appointment.statusBeforeReschedule || "pending";
          changes = {
            status: previousStatus,
            proposedDateTime: null,
            statusBeforeReschedule: null,
          };
          if (
            previousStatus === "accepted" &&
            appointment.confirmedDateTime &&
            appointment.confirmedDateTime > new Date()
          ) {
            reserveFor = [appointment.confirmedDateTime];
          }
          title = "Alternative viewing time declined";
          message = "The seeker declined the alternative viewing time.";
        }

        appendHistory(
          appointment,
          changes.status,
          req.user._id,
          req.body.action === "accept"
            ? "Alternative viewing time accepted."
            : "Alternative viewing time declined."
        );
        const { appointment: updated, warning: slotWarning } =
          await saveAppointmentTransition({
            appointment,
            token,
            changes,
            reserveFor,
          });
        await recordAuditEvent({
          actor: req.user._id,
          actorRole: req.user.role,
          action:
            req.body.action === "accept"
              ? "APPOINTMENT_ALTERNATIVE_ACCEPTED"
              : "APPOINTMENT_ALTERNATIVE_REJECTED",
          entityType: "Appointment",
          entityId: updated._id,
          description:
            req.body.action === "accept"
              ? "Seeker accepted the alternative viewing time."
              : "Seeker declined the alternative viewing time.",
          metadata: { status: updated.status },
        });
        const notificationWarning = await notifyParticipant({
          appointment: updated,
          recipient: updated.landlord,
          sender: req.user._id,
          title,
          message,
        });
        res.status(200).json({
          message:
            req.body.action === "accept"
              ? "Alternative viewing time confirmed."
              : "Alternative viewing time declined.",
          appointment: toPublicAppointment(updated),
          warning: combineWarnings(slotWarning, notificationWarning) || undefined,
        });
      }
    );
  } catch (error) {
    return respondWithError(res, error, "Alternative appointment response error");
  }
};

const cancelAppointment = async (req, res) => {
  try {
    const id = getAppointmentId(req.params.id);
    validateBody(req.body, ["reason"]);
    const cancellationReason = validateText(
      req.body.reason,
      "Cancellation reason",
      500
    );

    await withAppointmentClaim(
      {
        id,
        ownerField: "seeker",
        ownerId: req.user._id,
        allowedStatuses: ACTIVE_STATUSES,
      },
      async (appointment, token) => {
        appendHistory(
          appointment,
          "cancelled",
          req.user._id,
          cancellationReason || "Seeker cancelled the appointment."
        );
        const { appointment: updated, warning: slotWarning } =
          await saveAppointmentTransition({
            appointment,
            token,
            changes: {
              status: "cancelled",
              cancellationReason,
              statusBeforeReschedule: null,
              proposedDateTime: null,
              activeKey: undefined,
            },
          });
        await recordAuditEvent({
          actor: req.user._id,
          actorRole: req.user.role,
          action: "APPOINTMENT_CANCELLED",
          entityType: "Appointment",
          entityId: updated._id,
          description: "Seeker cancelled a viewing appointment.",
          metadata: { status: updated.status },
        });
        const notificationWarning = await notifyParticipant({
          appointment: updated,
          recipient: updated.landlord,
          sender: req.user._id,
          title: "Viewing request cancelled",
          message: "The seeker cancelled the viewing appointment.",
        });
        res.status(200).json({
          message: "Viewing appointment cancelled.",
          appointment: toPublicAppointment(updated),
          warning: combineWarnings(slotWarning, notificationWarning) || undefined,
        });
      }
    );
  } catch (error) {
    return respondWithError(res, error, "Cancel appointment error");
  }
};

const completeAppointment = async (req, res) => {
  try {
    const id = getAppointmentId(req.params.id);
    validateBody(req.body || {}, []);

    await withAppointmentClaim(
      {
        id,
        ownerField: "landlord",
        ownerId: req.user._id,
        allowedStatuses: ["accepted", "confirmed"],
      },
      async (appointment, token) => {
        if (!appointment.confirmedDateTime) {
          throw new RequestError(409, "This appointment has no confirmed time.");
        }
        const { durationMinutes } = getAppointmentConfig();
        const appointmentEnd =
          appointment.confirmedDateTime.getTime() +
          durationMinutes * 60 * 1000;
        if (appointmentEnd > Date.now()) {
          throw new RequestError(
            409,
            "The appointment can be completed after its scheduled viewing time."
          );
        }

        appendHistory(
          appointment,
          "completed",
          req.user._id,
          "Viewing completed."
        );
        const { appointment: updated, warning: slotWarning } =
          await saveAppointmentTransition({
            appointment,
            token,
            changes: {
              status: "completed",
              activeKey: undefined,
            },
          });
        await recordAuditEvent({
          actor: req.user._id,
          actorRole: req.user.role,
          action: "APPOINTMENT_COMPLETED",
          entityType: "Appointment",
          entityId: updated._id,
          description: "Landlord marked a viewing appointment complete.",
          metadata: { status: updated.status },
        });
        const notificationWarning = await notifyParticipant({
          appointment: updated,
          recipient: updated.seeker,
          sender: req.user._id,
          title: "Viewing marked complete",
          message: "The landlord marked your property viewing as complete.",
        });
        res.status(200).json({
          message: "Viewing marked as completed.",
          appointment: toPublicAppointment(updated),
          warning: combineWarnings(slotWarning, notificationWarning) || undefined,
        });
      }
    );
  } catch (error) {
    return respondWithError(res, error, "Complete appointment error");
  }
};

module.exports = {
  createAppointment,
  getMyAppointments,
  getReceivedAppointments,
  getAppointmentDetails,
  respondToAppointment,
  respondToAlternative,
  cancelAppointment,
  completeAppointment,
  getAppointmentConfig,
};
