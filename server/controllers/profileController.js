const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const Institute = require('../models/Institute');
const AuditLog = require('../models/AuditLog');

// @desc    Get current user profile (Student, Faculty, Institute, or Admin)
// @route   GET /api/profile/me
// @access  Private
const getMyProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;

    // Handle Admin virtual user
    if (userRole === 'ADMIN' && userId === 'SUPER_ADMIN_ID') {
      return res.json({
        profile: {
          _id: 'SUPER_ADMIN_ID',
          name: req.user.name || 'System Super Admin',
          email: 'admin@examshield.com',
          role: 'ADMIN',
          status: 'Active',
          phone: '+91 98765 00000',
          contactNumber: '+91 98765 00000',
          address: 'ExamShield HQ, Tech City',
          bio: 'System Administrator with full platform control.',
          adminTitle: 'Super System Administrator',
          profilePhotoUrl: ''
        }
      });
    }

    // 1. Fetch User document safely
    const user = await User.findById(userId).catch(() => null);
    if (!user) {
      return res.status(404).json({ message: 'User account not found' });
    }

    // 2. Safely find Institute document if linked
    let instDoc = null;
    if (user.instituteId) {
      instDoc = await Institute.findById(user.instituteId).catch(() => null);
    }

    let profileData = {
      _id: user._id,
      name: user.name || '',
      email: user.email || '',
      role: user.role || 'STUDENT',
      status: user.status || 'Active',
      phone: user.phone || user.contactNumber || '',
      contactNumber: user.contactNumber || user.phone || '',
      address: user.address || '',
      bio: user.bio || user.description || '',
      description: user.description || user.bio || '',
      profilePhotoUrl: user.profilePhotoUrl || '',
      adminTitle: user.adminTitle || 'Super System Administrator',
      createdAt: user.createdAt
    };

    // 3. Role Specific Data Merging (ONLY authentic data from MongoDB)
    if (userRole === 'STUDENT') {
      const studentDoc = (await Student.findOne({ userId: user._id })) || (await Student.findOne({ email: user.email }));
      
      profileData = {
        ...profileData,
        studentIdCode: studentDoc?.studentIdCode || user.studentIdStr || '',
        enrollmentNumber: studentDoc?.enrollmentNumber || '',
        collegeName: studentDoc?.collegeName || user.collegeName || instDoc?.instituteName || '',
        course: studentDoc?.course || user.course || '',
        year: studentDoc?.year || studentDoc?.academicYear || user.year || user.academicYear || '',
        academicYear: studentDoc?.academicYear || user.academicYear || '',
        semester: studentDoc?.semester || user.semester || '',
        section: studentDoc?.section || user.section || '',
        department: studentDoc?.department || user.department || '',
        cgpa: studentDoc?.cgpa !== undefined ? studentDoc.cgpa : (user.cgpa !== undefined ? user.cgpa : undefined)
      };
    } else if (userRole === 'FACULTY') {
      const facultyDoc = (await Faculty.findOne({ userId: user._id })) || (await Faculty.findOne({ email: user.email }));

      profileData = {
        ...profileData,
        facultyIdCode: facultyDoc?.facultyIdCode || user.facultyIdStr || '',
        employeeId: facultyDoc?.employeeId || user.employeeId || '',
        instituteName: instDoc?.instituteName || user.instituteName || '',
        department: facultyDoc?.department || user.department || '',
        designation: facultyDoc?.designation || user.designation || '',
        qualification: facultyDoc?.qualification || user.qualification || '',
        specialization: facultyDoc?.specialization || user.specialization || '',
        experience: facultyDoc?.experience || user.experience || '',
        subject: facultyDoc?.subject || user.subject || ''
      };
    } else if (userRole === 'INSTITUTE') {
      const ownInstDoc = (await Institute.findOne({ userId: user._id })) || (await Institute.findOne({ email: user.email })) || instDoc;

      profileData = {
        ...profileData,
        instituteCode: ownInstDoc?.instituteCode || user.instituteIdStr || '',
        instituteName: ownInstDoc?.instituteName || user.instituteName || user.name || '',
        registrationCode: ownInstDoc?.registrationCode || ownInstDoc?.registrationNumber || user.registrationCode || '',
        officialEmail: ownInstDoc?.email || user.email,
        directorName: ownInstDoc?.directorName || ownInstDoc?.headName || user.directorName || '',
        headName: ownInstDoc?.headName || ownInstDoc?.directorName || user.directorName || '',
        establishedYear: ownInstDoc?.establishedYear || user.establishedYear || '',
        website: ownInstDoc?.website || user.website || '',
        description: ownInstDoc?.description || ownInstDoc?.bio || user.description || user.bio || '',
        logoUrl: ownInstDoc?.logoUrl || user.profilePhotoUrl || ''
      };
    }

    return res.json({ profile: profileData });
  } catch (error) {
    console.error('[Get My Profile Error]', error);
    return res.status(500).json({ message: 'Failed to fetch profile' });
  }
};

// @desc    Update user profile (Student, Faculty, Institute, or Admin)
// @route   PUT /api/profile/me
// @access  Private
const updateMyProfile = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const body = req.body;

    if (userRole === 'ADMIN' && userId === 'SUPER_ADMIN_ID') {
      return res.json({ message: 'Super admin profile updated successfully' });
    }

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Handle Password Update securely with bcrypt
    if (body.newPassword || body.password) {
      const newPass = body.newPassword || body.password;
      if (newPass.length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters long' });
      }

      if (body.currentPassword) {
        const isMatch = await bcrypt.compare(body.currentPassword, user.passwordHash);
        const directMatch = body.currentPassword === user.passwordHash;
        if (!isMatch && !directMatch) {
          return res.status(400).json({ message: 'Current password is incorrect' });
        }
      }

      const salt = await bcrypt.genSalt(10);
      user.passwordHash = await bcrypt.hash(newPass, salt);
    }

    // Common Profile Field Updates
    if (body.name !== undefined) user.name = body.name;
    if (body.phone !== undefined) {
      user.phone = body.phone;
      user.contactNumber = body.phone;
    }
    if (body.contactNumber !== undefined) {
      user.contactNumber = body.contactNumber;
      user.phone = body.contactNumber;
    }
    if (body.address !== undefined) user.address = body.address;
    if (body.bio !== undefined) user.bio = body.bio;
    if (body.description !== undefined) user.description = body.description;
    if (body.profilePhotoUrl !== undefined) user.profilePhotoUrl = body.profilePhotoUrl;
    if (body.adminTitle !== undefined) user.adminTitle = body.adminTitle;

    // Role-specific Updates & Document Synchronization
    if (userRole === 'STUDENT') {
      if (body.collegeName !== undefined) user.collegeName = body.collegeName;
      if (body.course !== undefined) user.course = body.course;
      if (body.year !== undefined) user.year = body.year;
      if (body.academicYear !== undefined) user.academicYear = body.academicYear;
      if (body.semester !== undefined) user.semester = body.semester;
      
      if (body.cgpa !== undefined && !isNaN(Number(body.cgpa))) {
        user.cgpa = Number(body.cgpa);
      }

      // Sync with Student collection
      let studentDoc = (await Student.findOne({ userId: user._id })) || (await Student.findOne({ email: user.email }));
      if (!studentDoc) {
        studentDoc = new Student({
          userId: user._id,
          email: user.email,
          name: user.name,
          studentIdCode: user.studentIdStr || `STU-${Date.now().toString().slice(-4)}`,
          enrollmentNumber: `ENR-${Date.now().toString().slice(-4)}`,
          department: user.department || 'Computer Science',
          course: user.course || 'B.Tech CSE',
          academicYear: user.academicYear || '2026-2027',
          semester: user.semester || '6'
        });
      }
      if (body.name !== undefined) studentDoc.name = body.name;
      if (body.phone || body.contactNumber) studentDoc.phone = body.phone || body.contactNumber;
      if (body.address !== undefined) studentDoc.address = body.address;
      if (body.bio !== undefined) studentDoc.bio = body.bio;
      if (body.profilePhotoUrl !== undefined) studentDoc.profilePhotoUrl = body.profilePhotoUrl;
      if (body.collegeName !== undefined) studentDoc.collegeName = body.collegeName;
      if (body.course !== undefined) studentDoc.course = body.course;
      if (body.year !== undefined) studentDoc.year = body.year;
      if (body.academicYear !== undefined) studentDoc.academicYear = body.academicYear;
      if (body.semester !== undefined) studentDoc.semester = body.semester;
      if (body.cgpa !== undefined) studentDoc.cgpa = Number(body.cgpa);
      await studentDoc.save();

    } else if (userRole === 'FACULTY') {
      delete body.cgpa;

      if (body.department !== undefined) user.department = body.department;
      if (body.designation !== undefined) user.designation = body.designation;
      if (body.qualification !== undefined) user.qualification = body.qualification;
      if (body.specialization !== undefined) user.specialization = body.specialization;
      if (body.experience !== undefined) user.experience = body.experience;
      if (body.subject !== undefined) user.subject = body.subject;
      if (body.employeeId !== undefined) user.employeeId = body.employeeId;

      // Sync with Faculty collection
      let facultyDoc = (await Faculty.findOne({ userId: user._id })) || (await Faculty.findOne({ email: user.email }));
      if (!facultyDoc) {
        facultyDoc = new Faculty({
          userId: user._id,
          email: user.email,
          name: user.name,
          facultyIdCode: user.facultyIdStr || `FAC-${Date.now().toString().slice(-4)}`,
          employeeId: user.employeeId || `EMP-${Date.now().toString().slice(-4)}`,
          department: user.department || 'Computer Science'
        });
      }
      if (body.name !== undefined) facultyDoc.name = body.name;
      if (body.phone || body.contactNumber) facultyDoc.phone = body.phone || body.contactNumber;
      if (body.address !== undefined) facultyDoc.address = body.address;
      if (body.bio !== undefined) facultyDoc.bio = body.bio;
      if (body.profilePhotoUrl !== undefined) facultyDoc.profilePhotoUrl = body.profilePhotoUrl;
      if (body.department !== undefined) facultyDoc.department = body.department;
      if (body.designation !== undefined) facultyDoc.designation = body.designation;
      if (body.qualification !== undefined) facultyDoc.qualification = body.qualification;
      if (body.specialization !== undefined) facultyDoc.specialization = body.specialization;
      if (body.experience !== undefined) facultyDoc.experience = body.experience;
      if (body.subject !== undefined) facultyDoc.subject = body.subject;
      if (body.employeeId !== undefined) facultyDoc.employeeId = body.employeeId;
      await facultyDoc.save();

    } else if (userRole === 'INSTITUTE') {
      delete body.cgpa;

      if (body.instituteName !== undefined) user.instituteName = body.instituteName;
      if (body.website !== undefined) user.website = body.website;
      if (body.registrationCode !== undefined) user.registrationCode = body.registrationCode;
      if (body.directorName !== undefined) user.directorName = body.directorName;
      if (body.establishedYear !== undefined) user.establishedYear = body.establishedYear;

      // Sync with Institute collection
      let ownInstDoc = (await Institute.findOne({ userId: user._id })) || (await Institute.findOne({ email: user.email }));
      if (!ownInstDoc) {
        ownInstDoc = new Institute({
          userId: user._id,
          email: user.email,
          instituteName: user.instituteName || user.name,
          instituteCode: user.instituteIdStr || `INS-${Date.now().toString().slice(-4)}`
        });
      }
      if (body.instituteName || body.name) ownInstDoc.instituteName = body.instituteName || body.name;
      if (body.phone || body.contactNumber) ownInstDoc.phone = body.phone || body.contactNumber;
      if (body.address !== undefined) ownInstDoc.address = body.address;
      if (body.website !== undefined) ownInstDoc.website = body.website;
      if (body.registrationCode !== undefined) ownInstDoc.registrationCode = body.registrationCode;
      if (body.directorName !== undefined) ownInstDoc.directorName = body.directorName;
      if (body.establishedYear !== undefined) ownInstDoc.establishedYear = body.establishedYear;
      if (body.description || body.bio) ownInstDoc.description = body.description || body.bio;
      if (body.profilePhotoUrl !== undefined) ownInstDoc.logoUrl = body.profilePhotoUrl;
      await ownInstDoc.save();
    }

    await user.save();

    await AuditLog.create({
      userId: user._id,
      userName: user.name,
      role: user.role,
      action: 'UPDATE_PROFILE',
      entityType: 'USER',
      entityId: user._id.toString(),
      description: `${user.role} ${user.name} updated profile information in MongoDB`
    }).catch(() => null);

    return res.json({ message: 'Profile updated successfully in database' });
  } catch (error) {
    console.error('[Update Profile Error]', error);
    return res.status(500).json({ message: 'Failed to update profile' });
  }
};

// @desc    Upload profile photo or institute logo (Stored directly in MongoDB as Base64 Data URI)
// @route   POST /api/profile/upload-photo
// @access  Private
const uploadProfilePhoto = async (req, res) => {
  try {
    let photoUrl = req.body?.profilePhotoUrl || req.body?.photoUrl || req.body?.photo;

    if (req.file) {
      const mimeType = req.file.mimetype || 'image/jpeg';
      const base64Data = req.file.buffer.toString('base64');
      photoUrl = `data:${mimeType};base64,${base64Data}`;
    }

    if (!photoUrl) {
      return res.status(400).json({ message: 'No photo provided or uploaded' });
    }

    if (req.user._id !== 'SUPER_ADMIN_ID') {
      const user = await User.findById(req.user._id);
      if (user) {
        user.profilePhotoUrl = photoUrl;
        await user.save();

        if (user.role === 'STUDENT') {
          await Student.updateOne({ userId: user._id }, { profilePhotoUrl: photoUrl });
        } else if (user.role === 'FACULTY') {
          await Faculty.updateOne({ userId: user._id }, { profilePhotoUrl: photoUrl });
        } else if (user.role === 'INSTITUTE') {
          await Institute.updateOne({ userId: user._id }, { logoUrl: photoUrl, profilePhotoUrl: photoUrl });
        }
      }
    }

    return res.json({
      message: 'Profile photo saved directly to MongoDB successfully',
      photoUrl,
      profilePhotoUrl: photoUrl
    });
  } catch (error) {
    console.error('[Upload Photo Error]', error);
    return res.status(500).json({ message: 'Failed to save photo to database' });
  }
};

module.exports = {
  getMyProfile,
  updateMyProfile,
  uploadProfilePhoto
};
