// PATEL NAIL ARTS - AUTOMATIC EMAIL SYSTEM

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const nodemailer = require("nodemailer");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
    origin: process.env.WEBSITE_ORIGIN || "http://127.0.0.1:5500"
}));

app.use(express.json({ limit: "1mb" }));

// EMAIL CONFIGURATION

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// PHOTO UPLOAD CONFIGURATION

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 3,
        fields: 15,
        fieldSize: 10000
    },
    fileFilter: function (req, file, cb) {
        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Invalid image format."));
        }
    }
});

const bookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

// SERVER STATUS

app.get("/", function (req, res) {
    res.send("Patel Nail Arts Backend is Running");
});

// AUTOMATIC APPOINTMENT EMAIL

app.post(
    "/api/appointment",
    bookingLimiter,
    upload.fields([
        { name: "handPhoto", maxCount: 1 },
        { name: "referencePhoto", maxCount: 1 },
        { name: "finalDesign", maxCount: 1 }
    ]),

    async function (req, res) {
        try {
            const {
                name,
                phone,
                email,
                service,
                message,
                consent
            } = req.body;

            if (!name || !phone || !email || !service) {
                return res.status(400).json({
                    success: false,
                    message: "Please complete all required fields."
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid email address."
                });
            }

            if (consent !== "true") {
                return res.status(400).json({
                    success: false,
                    message: "Privacy consent is required."
                });
            }

            const attachments = [];
            const files = req.files || {};

            const photoTypes = {
                handPhoto: "01-Customer-Hand",
                referencePhoto: "02-Reference-Design",
                finalDesign: "03-Final-Nail-Design"
            };

            const extensions = {
                "image/jpeg": ".jpg",
                "image/png": ".png",
                "image/webp": ".webp"
            };

            for (const field of Object.keys(photoTypes)) {
                if (files[field] && files[field][0]) {
                    const file = files[field][0];

                    attachments.push({
                        filename: photoTypes[field] +
                            extensions[file.mimetype],
                        content: file.buffer,
                        contentType: file.mimetype
                    });
                }
            }

            const mailOptions = {
                from: {
                    name: "Patel Nail Arts Website",
                    address: process.env.EMAIL_USER
                },

                to: process.env.EMAIL_TO ||
                    process.env.EMAIL_USER,

                replyTo: email,

                subject: "New Nail Art Appointment Request",

                text: [
                    "PATEL NAIL ARTS",
                    "NEW APPOINTMENT REQUEST",
                    "",
                    "Customer Name: " + name,
                    "Mobile Number: " + phone,
                    "Email Address: " + email,
                    "Selected Service: " + service,
                    "",
                    "Customer Message:",
                    message || "No additional message.",
                    "",
                    "Privacy Consent: Accepted",
                    "Attached Photos: " + attachments.length,
                    "",
                    "Received: " + new Date().toISOString()
                ].join("\n"),

                attachments: attachments
            };

            const result = await transporter.sendMail(mailOptions);

            if (!result.accepted.length) {
                throw new Error("Email was not accepted.");
            }

            res.status(200).json({
                success: true,
                message: "Appointment request sent successfully!"
            });

        } catch (error) {
            console.error("Email sending failed.");

            res.status(500).json({
                success: false,
                message: "Unable to send appointment request."
            });
        }
    }
);

// UPLOAD ERROR HANDLING

app.use(function (error, req, res, next) {
    res.status(400).json({
        success: false,
        message: "Invalid upload. Maximum 5 MB per photo."
    });
});

// START LOCAL SERVER

app.listen(PORT, "127.0.0.1", function () {
    console.log("====================================");
    console.log("PATEL NAIL ARTS BACKEND");
    console.log("Server: http://127.0.0.1:" + PORT);
    console.log("====================================");
});