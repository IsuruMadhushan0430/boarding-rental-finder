const Inquiry = require("../models/Inquiry");
const Message = require("../models/Message");

const findParticipantInquiry = (inquiryId, userId) =>
  Inquiry.findOne({
    _id: inquiryId,
    $or: [{ seeker: userId }, { landlord: userId }],
  });

const markConversationRead = async (inquiry, userId) => {
  const readAt = new Date();
  const [messageResult] = await Promise.all([
    Message.updateMany(
      { inquiry: inquiry._id, receiver: userId, isRead: false },
      { $set: { isRead: true, readAt } }
    ),
    inquiry.landlord.toString() === userId.toString()
      ? Inquiry.updateOne(
          { _id: inquiry._id, initialMessageReadAt: null },
          { $set: { initialMessageReadAt: readAt } }
        )
      : Promise.resolve(null),
  ]);

  return {
    readAt,
    modifiedCount: messageResult.modifiedCount || 0,
  };
};

module.exports = {
  findParticipantInquiry,
  markConversationRead,
};
