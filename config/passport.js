
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;

const User = require("../models/userModel");
const { generateReferralCode } = require("../services/referralService");



passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: "/auth/google/callback"
        },

        async (accessToken, refreshToken, profile, done) => {
            try {

            

                const email = profile.emails?.[0]?.value
                    ?.trim()
                    .toLowerCase();

                const isEmailVerified =
                    profile._json?.email_verified === true ||
                    profile.emails?.[0]?.verified === true;

                if (!email) {
                    return done(new Error("GOOGLE_EMAIL_NOT_FOUND"), null);
                }

                if (!isEmailVerified) {
                    return done(new Error("GOOGLE_EMAIL_NOT_VERIFIED"), null);
                }

                const googleProfileImage =
                    profile.photos?.[0]?.value || null;

             
                    

                let user = await User.findOne({ email });

                if (user) {

           

                    if (user.isBlocked) {
                        return done(new Error("USER_BLOCKED"), null);
                    }

                  
                    
                    if (
                        user.googleId &&
                        user.googleId !== profile.id
                    ) {
                        return done(
                            new Error("GOOGLE_ACCOUNT_MISMATCH"),
                            null
                        );
                    }

                    // Link Google account if not already linked.
                    if (!user.googleId) {
                        user.googleId = profile.id;
                    }

                    // 5. UPDATE GOOGLE PROFILE IMAGE
                

                    const oldGoogleProfileImage =
                        user.googleProfileImage;

                    if (googleProfileImage) {

                        user.googleProfileImage = googleProfileImage;

                        // Update profile image only if the user has not selected a custom profile image.
                        if (
                            !user.profileImage ||
                            user.profileImage === "default-profile.png" ||
                            user.profileImage === oldGoogleProfileImage
                        ) {
                            user.profileImage = googleProfileImage;
                        }

                    } else if (!user.profileImage) {

                        user.profileImage = "default-profile.png";
                    }

                    await user.save();

                    return done(null, user);
                }

                // 6. CREATE NEW GOOGLE USER

                user = new User({
                    name: profile.displayName || "Google User",
                    email,
                    googleId: profile.id,
                    password: null,

                    profileImage:
                        googleProfileImage || "default-profile.png",

                    googleProfileImage,

                    referralCode: generateReferralCode(),

                    isVerified: true,
                    isBlocked: false
                });

                await user.save();

                return done(null, user);

            } catch (error) {

                // 7. HANDLE ERRORS

                console.error("Google authentication error:", error);

                if (error.code === 11000) {
                    return done(
                        new Error("GOOGLE_ACCOUNT_ALREADY_EXISTS"),
                        null
                    );
                }

                return done(error, null);
            }
        }
    )
);
// EXPORT PASSPORT

module.exports = passport;
