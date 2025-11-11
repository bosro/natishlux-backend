const express = require('express');
const router = express.Router();
const { uploadSingle, uploadMultiple, isS3Configured } = require('../services/s3Service');
const { protect, authorize } = require('../middleware/auth');

// Check if upload is available
if (!uploadSingle || !uploadMultiple) {
  console.error('Upload service not properly configured');
}

// Upload single image
router.post('/image', protect, authorize('admin'), (req, res) => {
  if (!uploadSingle) {
    return res.status(503).json({
      success: false,
      message: 'Upload service not configured'
    });
  }

  uploadSingle(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    // Return appropriate URL based on storage type
    const imageUrl = isS3Configured 
      ? req.file.location 
      : `${process.env.BACKEND_URL || 'http://localhost:5000'}/uploads/products/${req.file.filename}`;

    res.status(200).json({
      success: true,
      data: {
        url: imageUrl,
        key: req.file.key || req.file.filename
      }
    });
  });
});

// Upload multiple images
router.post('/images', protect, authorize('admin'), (req, res) => {
  if (!uploadMultiple) {
    return res.status(503).json({
      success: false,
      message: 'Upload service not configured'
    });
  }

  uploadMultiple(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No files uploaded'
      });
    }

    const urls = req.files.map(file => ({
      url: isS3Configured 
        ? file.location 
        : `${process.env.BACKEND_URL || 'http://localhost:5000'}/uploads/products/${file.filename}`,
      key: file.key || file.filename
    }));

    res.status(200).json({
      success: true,
      data: urls
    });
  });
});

module.exports = router;