const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'examshield_super_secret_jwt_key_2026_proctor_platform');
      
      if (decoded.role === 'ADMIN') {
        req.user = {
          _id: decoded.id,
          name: decoded.name || 'System Super Admin',
          role: 'ADMIN'
        };
        return next();
      }

      req.user = await User.findById(decoded.id).select('-passwordHash');
      if (!req.user) {
        return res.status(401).json({ message: 'User account not found' });
      }

      if (req.user.status === 'Suspended' || req.user.status === 'Blocked' || req.user.status === 'Deactivated') {
        return res.status(403).json({ message: `Your account has been ${req.user.status.toLowerCase()}. Please contact system administrator.` });
      }

      return next();
    } catch (error) {
      console.error('[Auth Error]', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

module.exports = { protect };
