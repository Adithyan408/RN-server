import './env.js';
import passport from 'passport';
import {
  Strategy as GoogleStrategy,
  type Profile,
  type VerifyCallback,
} from 'passport-google-oauth20';
import User from '../modules/users modules/user/user.model.js';
import type {} from '../shared/interfaces/express.js';

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (
      _accessToken: string,
      _refreshToken: string,
      profile: Profile,
      done: VerifyCallback,
    ) => {
      try {
        let user = await User.findOne({ googleId: profile.id });

        if (!user) {
          const email = profile.emails?.[0]?.value;
          if (!email) {
            return done(new Error('Google account email is unavailable'));
          }

          user = await User.create({
            googleId: profile.id,
            name: profile.displayName,
            email,
          });
        }

        if (user.isBlocked) {
          return done(null, false, { message: 'User is Blocked by Admin' });
        }

        return done(null, user);
      } catch (err) {
        return done(err);
      }
    },
  ),
);

passport.serializeUser((user: Express.User, done) => done(null, user.id));

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await User.findById(id)
      .select('_id name email profileImage phone isBlocked isAdmin status googleId referralCode')
      .lean()
      .exec();
    done(null, (user as Express.User | null) ?? null);
  } catch (err) {
    done(err, null);
  }
});

export default passport;
