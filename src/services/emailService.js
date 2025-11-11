const nodemailer = require('nodemailer');
const logger = require('../config/logger');

// Create reusable transporter
const createTransporter = () => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    console.warn('Email service not configured. Emails will not be sent.');
    return null;
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

const transporter = createTransporter();

// Email templates
const emailTemplates = {
  orderConfirmation: (order, user) => ({
    subject: `Order Confirmation - ${order.orderNumber}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #e0245e, #c01d4f); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .order-details { background: white; padding: 20px; margin: 20px 0; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
          .item { display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid #eee; }
          .item:last-child { border-bottom: none; }
          .total { font-size: 18px; font-weight: bold; color: #e0245e; margin-top: 15px; padding-top: 15px; border-top: 2px solid #e0245e; }
          .button { display: inline-block; background: #e0245e; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Thank You for Your Order! 🎉</h1>
            <p>Order #${order.orderNumber}</p>
          </div>
          
          <div class="content">
            <p>Hi ${user.firstName},</p>
            <p>We've received your order and we're getting it ready. We'll send you a shipping confirmation email as soon as your order ships.</p>
            
            <div class="order-details">
              <h2>Order Details</h2>
              ${order.items.map(item => `
                <div class="item">
                  <div>
                    <strong>${item.name}</strong><br>
                    <span style="color: #666;">Qty: ${item.quantity}</span>
                  </div>
                  <div style="text-align: right;">
                    <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
                  </div>
                </div>
              `).join('')}
              
              <div style="margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee;">
                <div style="display: flex; justify-content: space-between; margin: 8px 0;">
                  <span>Subtotal:</span>
                  <span>$${order.pricing.subtotal.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 8px 0;">
                  <span>Shipping:</span>
                  <span>${order.pricing.shipping === 0 ? 'FREE' : '$' + order.pricing.shipping.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin: 8px 0;">
                  <span>Tax:</span>
                  <span>$${order.pricing.tax.toFixed(2)}</span>
                </div>
                <div class="total">
                  <div style="display: flex; justify-content: space-between;">
                    <span>Total:</span>
                    <span>$${order.pricing.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="order-details">
              <h3>Shipping Address</h3>
              <p>
                ${order.shippingAddress.street}<br>
                ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.zipCode}<br>
                ${order.shippingAddress.country}
              </p>
            </div>

            <div style="text-align: center;">
              <a href="${process.env.FRONTEND_URL}/order-confirmation.html?order=${order.orderNumber}" class="button">
                View Order Details
              </a>
            </div>
          </div>

          <div class="footer">
            <p>Questions? Contact us at <a href="mailto:Natishlux@gmail.com">Natishlux@gmail.com</a></p>
            <p>&copy; ${new Date().getFullYear()} Natishlux. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  }),

  orderShipped: (order, user, trackingNumber) => ({
    subject: `Your Order Has Shipped - ${order.orderNumber}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #27ae60, #229954); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .tracking-box { background: white; padding: 20px; margin: 20px 0; border-radius: 8px; text-align: center; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
          .tracking-number { font-size: 24px; font-weight: bold; color: #27ae60; margin: 15px 0; }
          .button { display: inline-block; background: #27ae60; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📦 Your Order is On The Way!</h1>
            <p>Order #${order.orderNumber}</p>
          </div>
          
          <div class="content">
            <p>Hi ${user.firstName},</p>
            <p>Great news! Your order has been shipped and is on its way to you.</p>
            
            <div class="tracking-box">
              <p style="margin: 0; color: #666;">Tracking Number</p>
              <div class="tracking-number">${trackingNumber}</div>
              <a href="https://www.fedex.com/apps/fedextrack/?tracknumbers=${trackingNumber}" class="button" target="_blank">
                Track Your Package
              </a>
            </div>

            <p style="margin-top: 30px;">Your package should arrive within 3-7 business days. You can track your shipment using the tracking number above.</p>
          </div>

          <div class="footer">
            <p>Questions? Contact us at <a href="mailto:Natishlux@gmail.com">Natishlux@gmail.com</a></p>
            <p>&copy; ${new Date().getFullYear()} Natishlux. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  }),

  welcomeEmail: (user) => ({
    subject: 'Welcome to Natishlux! 🎉',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: 'Arial', sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #e0245e, #c01d4f); color: white; padding: 40px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
          .button { display: inline-block; background: #e0245e; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to Natishlux!</h1>
            <p>Your journey to fabulous hair starts here</p>
          </div>
          
          <div class="content">
            <p>Hi ${user.firstName},</p>
            <p>Thank you for joining Natishlux! We're thrilled to have you as part of our community.</p>
            
            <p>Here's what you can look forward to:</p>
            <ul>
              <li>✨ Premium quality wigs and hair bundles</li>
              <li>🚚 Fast and free shipping on orders over $99</li>
              <li>💝 Exclusive member offers and early access to new products</li>
              <li>🎯 Personalized recommendations</li>
            </ul>

            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.FRONTEND_URL}/shop.html" class="button">
                Start Shopping
              </a>
            </div>

            <p>If you have any questions, our team is always here to help!</p>
          </div>

          <div class="footer">
            <p>Contact us at <a href="mailto:Natishlux@gmail.com">Natishlux@gmail.com</a></p>
            <p>&copy; ${new Date().getFullYear()} Natishlux. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  })
};

// Send email function
const sendEmail = async (to, template) => {
  if (!transporter) {
    logger.warn('Email transporter not configured. Skipping email send.');
    return { success: false, message: 'Email service not configured' };
  }

  try {
    const mailOptions = {
      from: `"Natishlux" <${process.env.SMTP_USER}>`,
      to,
      subject: template.subject,
      html: template.html
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info(`Email sent: ${info.messageId}`);
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logger.error('Email send error:', error);
    return { success: false, error: error.message };
  }
};

// Export functions
module.exports = {
  sendOrderConfirmation: async (order, user) => {
    const template = emailTemplates.orderConfirmation(order, user);
    return await sendEmail(user.email, template);
  },

  sendOrderShipped: async (order, user, trackingNumber) => {
    const template = emailTemplates.orderShipped(order, user, trackingNumber);
    return await sendEmail(user.email, template);
  },

  sendWelcomeEmail: async (user) => {
    const template = emailTemplates.welcomeEmail(user);
    return await sendEmail(user.email, template);
  }
};