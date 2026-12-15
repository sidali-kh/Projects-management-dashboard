import nodemailer from "nodemailer";


const transporter = nodemailer.createTransport({
  host: process.env.GMAIL_HOST,
  port: process.env.GMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  }
});


const sendEmail = async ({ to, subject, body }) => {
  try {
    if (!to || !subject || !body) {
      throw new Error("to, subject, and body are required");
    }

    const response = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.GMAIL_USER,
      to,
      subject,
      html: body,
    });

    return response;
  } catch (error) {
    console.error("Failed to send email:", error.message);
    throw error;
  }
};

export default sendEmail;
