const verifyInstituteOwnership = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  // System Super Admin can bypass institute boundary check
  if (req.user.role === 'ADMIN') {
    return next();
  }

  const userInstituteId = req.user.instituteId ? req.user.instituteId.toString() : null;
  const requestedInstituteId = req.params.instituteId || req.body.instituteId || req.query.instituteId;

  if (requestedInstituteId && userInstituteId !== requestedInstituteId.toString()) {
    return res.status(403).json({ 
      message: 'Access Denied: You cannot access or modify resources belonging to another institute.' 
    });
  }

  next();
};

module.exports = { verifyInstituteOwnership };
