const multer = require("multer");
const path = require("path");

const allowedTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".pdf", "application/pdf"],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 2,
  },
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    if (allowedTypes.get(extension) === file.mimetype) {
      callback(null, true);
      return;
    }
    callback(new Error("Upload a PDF, JPEG, or PNG verification document."));
  },
});

const uploadVerificationDocuments = (req, res, next) => {
  upload.array("documents", 2)(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      res.status(status).json({
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Each verification document must be 5 MB or smaller."
            : "Upload no more than two verification documents.",
      });
      return;
    }

    res.status(400).json({
      message: error.message || "Invalid verification document upload.",
    });
  });
};

module.exports = { uploadVerificationDocuments };
