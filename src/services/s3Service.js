const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const multer = require('multer');
const multerS3 = require('multer-s3');
const path = require('path');
const crypto = require('crypto');

// Check if S3 is configured
const isS3Configured = () => {
  return !!(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_BUCKET_NAME &&
    process.env.AWS_REGION
  );
};

let s3Client = null;
let upload = null;
const BUCKET_NAME = process.env.AWS_BUCKET_NAME;

// Only initialize S3 if configured
if (isS3Configured()) {
  console.log('✓ AWS S3 configured - Image uploads will use S3');
  
  s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
  });

  // Generate unique filename
  const generateFileName = (originalName) => {
    const timestamp = Date.now();
    const randomString = crypto.randomBytes(8).toString('hex');
    const extension = path.extname(originalName);
    return `products/${timestamp}-${randomString}${extension}`;
  };

  // Multer configuration for S3
  upload = multer({
    storage: multerS3({
      s3: s3Client,
      bucket: BUCKET_NAME,
      contentType: multerS3.AUTO_CONTENT_TYPE,
      key: function (req, file, cb) {
        const fileName = generateFileName(file.originalname);
        cb(null, fileName);
      },
      metadata: function (req, file, cb) {
        cb(null, { fieldName: file.fieldname });
      }
    }),
    limits: {
      fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.startsWith('image/')) {
        return cb(new Error('Only image files are allowed!'), false);
      }
      cb(null, true);
    }
  });
} else {
  console.log('⚠ AWS S3 not configured - Image uploads will use local storage');
  
  // Fallback to local storage
  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      const uploadDir = path.join(__dirname, '../../uploads/products');
      // Create directory if it doesn't exist
      const fs = require('fs');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      cb(null, uploadDir);
    },
    filename: function (req, file, cb) {
      const timestamp = Date.now();
      const randomString = crypto.randomBytes(8).toString('hex');
      const extension = path.extname(file.originalname);
      cb(null, `${timestamp}-${randomString}${extension}`);
    }
  });

  upload = multer({
    storage: storage,
    limits: {
      fileSize: 5 * 1024 * 1024 // 5MB limit
    },
    fileFilter: (req, file, cb) => {
      if (!file.mimetype.startsWith('image/')) {
        return cb(new Error('Only image files are allowed!'), false);
      }
      cb(null, true);
    }
  });
}

// Upload single image
const uploadSingle = upload ? upload.single('image') : null;

// Upload multiple images
const uploadMultiple = upload ? upload.array('images', 5) : null;

// Delete image from S3
const deleteImage = async (imageUrl) => {
  if (!isS3Configured()) {
    // Delete from local storage
    try {
      const fs = require('fs');
      const filePath = path.join(__dirname, '../../', imageUrl.replace(process.env.BACKEND_URL || 'http://localhost:5000', ''));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return { success: true };
    } catch (error) {
      console.error('Local file delete error:', error);
      return { success: false, error: error.message };
    }
  }

  try {
    const key = imageUrl.split('.com/')[1];
    
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key
    });

    await s3Client.send(command);
    return { success: true };
  } catch (error) {
    console.error('S3 delete error:', error);
    return { success: false, error: error.message };
  }
};

// Get signed URL for private images
const getSignedImageUrl = async (key, expiresIn = 3600) => {
  if (!isS3Configured()) {
    throw new Error('S3 not configured');
  }

  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });
    return signedUrl;
  } catch (error) {
    console.error('S3 signed URL error:', error);
    throw error;
  }
};

module.exports = {
  uploadSingle,
  uploadMultiple,
  deleteImage,
  getSignedImageUrl,
  s3Client,
  BUCKET_NAME,
  isS3Configured: isS3Configured()
};