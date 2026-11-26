const dotenv = require('dotenv');
const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');

dotenv.config();

/**
 * Helper to create dates relative to today for realistic deadlines and timelines.
 * @param {number} daysOffset - Positive for future days, negative for past days.
 */
const daysFromNow = (daysOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d;
};

/**
 * Seeds MongoDB with realistic sample users, projects, tasks, comments, and notifications.
 * Only inserts when database has no users unless force=true.
 */
const seedDatabase = async ({ force = false } = {}) => {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  if (force) {
    await Promise.all([
      Notification.deleteMany({}),
      Comment.deleteMany({}),
      Task.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({})
    ]);
  }

  // Create sample team users (passwords hashed automatically via User pre-save hook)
  const users = await User.create([
    {
      name: 'Alex Morgan',
      email: 'alex@taskflow.io',
      password: 'Password123!',
      role: 'Project Manager'
    },
    {
      name: 'Priya Sharma',
      email: 'priya@taskflow.io',
      password: 'Password123!',
      role: 'Developer'
    },
    {
      name: 'Rahul Verma',
      email: 'rahul@taskflow.io',
      password: 'Password123!',
      role: 'Developer'
    },
    {
      name: 'Meera Nair',
      email: 'meera@taskflow.io',
      password: 'Password123!',
      role: 'Designer'
    },
    {
      name: 'Daniel Brooks',
      email: 'daniel@taskflow.io',
      password: 'Password123!',
      role: 'Admin'
    }
  ]);

  const [alex, priya, rahul, meera, daniel] = users;

  // Sample projects from internship specification
  const projects = await Project.create([
    {
      name: 'Website Development',
      description:
        'Redesign and launch the responsive corporate website with modern UI, SEO optimization, and fast CDN delivery.',
      startDate: daysFromNow(-20),
      deadline: daysFromNow(18),
      priority: 'High',
      owner: alex._id,
      members: [alex._id, priya._id, meera._id, daniel._id]
    },
    {
      name: 'Mobile Application',
      description:
        'Cross-platform productivity mobile app with offline task sync, push notifications, and biometric login.',
      startDate: daysFromNow(-14),
      deadline: daysFromNow(30),
      priority: 'Urgent',
      owner: alex._id,
      members: [alex._id, rahul._id, meera._id]
    },
    {
      name: 'Student Management System',
      description:
        'Academic portal for attendance tracking, course enrollment, grading workflows, and faculty analytics.',
      startDate: daysFromNow(-25),
      deadline: daysFromNow(12),
      priority: 'Medium',
      owner: priya._id,
      members: [alex._id, priya._id, rahul._id, daniel._id]
    },
    {
      name: 'E-commerce Website',
      description:
        'Full-featured online store with product filtering, cart management, Stripe checkout, and order tracking.',
      startDate: daysFromNow(-10),
      deadline: daysFromNow(25),
      priority: 'High',
      owner: alex._id,
      members: [alex._id, priya._id, rahul._id, meera._id, daniel._id]
    }
  ]);

  const [webProj, mobileProj, studentProj, ecomProj] = projects;

  // Sample tasks across different priorities, statuses, and deadlines (including 1 overdue task for dashboard demo)
  const tasks = await Task.create([
    // Website Development
    {
      title: 'Design Hero Section & Brand System',
      description: 'Create high-contrast SaaS hero layout, typography scale, and responsive grid tokens.',
      projectId: webProj._id,
      assignedTo: meera._id,
      createdBy: alex._id,
      priority: 'High',
      status: 'COMPLETED',
      startDate: daysFromNow(-18),
      dueDate: daysFromNow(-6)
    },
    {
      title: 'Build Responsive Navigation & Footer',
      description: 'Implement sticky header, mobile hamburger drawer, and accessible footer links.',
      projectId: webProj._id,
      assignedTo: priya._id,
      createdBy: alex._id,
      priority: 'Medium',
      status: 'COMPLETED',
      startDate: daysFromNow(-14),
      dueDate: daysFromNow(-3)
    },
    {
      title: 'Integrate Contact Form & Email Alerts',
      description: 'Validate inquiry inputs on frontend and connect Express endpoint with rate limiting.',
      projectId: webProj._id,
      assignedTo: priya._id,
      createdBy: alex._id,
      priority: 'High',
      status: 'IN PROGRESS',
      startDate: daysFromNow(-4),
      dueDate: daysFromNow(2)
    },
    {
      title: 'Run Lighthouse SEO & Accessibility Audit',
      description: 'Optimize image sizes, alt tags, and meta descriptions to hit 95+ Lighthouse score.',
      projectId: webProj._id,
      assignedTo: daniel._id,
      createdBy: alex._id,
      priority: 'Low',
      status: 'TO DO',
      startDate: daysFromNow(0),
      dueDate: daysFromNow(10)
    },

    // Mobile Application
    {
      title: 'Setup Push Notification Service',
      description: 'Configure Firebase Cloud Messaging tokens and background notification handlers.',
      projectId: mobileProj._id,
      assignedTo: rahul._id,
      createdBy: alex._id,
      priority: 'Urgent',
      status: 'IN PROGRESS',
      startDate: daysFromNow(-5),
      dueDate: daysFromNow(1)
    },
    {
      title: 'Design Onboarding Walkthrough Screens',
      description: 'Create 3 illustrated onboarding slides explaining offline sync and team spaces.',
      projectId: mobileProj._id,
      assignedTo: meera._id,
      createdBy: alex._id,
      priority: 'Medium',
      status: 'COMPLETED',
      startDate: daysFromNow(-12),
      dueDate: daysFromNow(-4)
    },
    {
      title: 'Implement Offline SQLite Task Cache',
      description: 'Queue task edits offline and reconcile automatically once connectivity returns.',
      projectId: mobileProj._id,
      assignedTo: rahul._id,
      createdBy: alex._id,
      priority: 'High',
      status: 'TO DO',
      startDate: daysFromNow(1),
      dueDate: daysFromNow(14)
    },

    // Student Management System
    {
      title: 'Create Student Attendance Schema & API',
      description: 'Build Mongoose models and REST endpoints for daily course attendance marking.',
      projectId: studentProj._id,
      assignedTo: priya._id,
      createdBy: priya._id,
      priority: 'High',
      status: 'COMPLETED',
      startDate: daysFromNow(-20),
      dueDate: daysFromNow(-10)
    },
    {
      title: 'Fix Gradebook CSV Export Bug',
      description: 'Ensure special characters in student names are escaped properly during CSV download.',
      projectId: studentProj._id,
      assignedTo: alex._id,
      createdBy: priya._id,
      priority: 'Urgent',
      status: 'TO DO',
      startDate: daysFromNow(-6),
      dueDate: daysFromNow(-1) // Overdue sample task
    },
    {
      title: 'Build Faculty Analytics Overview',
      description: 'Render semester pass rates and attendance charts with Chart.js.',
      projectId: studentProj._id,
      assignedTo: rahul._id,
      createdBy: priya._id,
      priority: 'Medium',
      status: 'IN PROGRESS',
      startDate: daysFromNow(-3),
      dueDate: daysFromNow(6)
    },

    // E-commerce Website
    {
      title: 'Build Product Catalog Filter & Search',
      description: 'Support category, price range, rating filters, and keyword search.',
      projectId: ecomProj._id,
      assignedTo: priya._id,
      createdBy: alex._id,
      priority: 'High',
      status: 'COMPLETED',
      startDate: daysFromNow(-9),
      dueDate: daysFromNow(-2)
    },
    {
      title: 'Design Shopping Cart Slide-over Drawer',
      description: 'Allow quantity updates, coupon codes, and live subtotal calculation.',
      projectId: ecomProj._id,
      assignedTo: meera._id,
      createdBy: alex._id,
      priority: 'Medium',
      status: 'IN PROGRESS',
      startDate: daysFromNow(-2),
      dueDate: daysFromNow(4)
    },
    {
      title: 'Integrate Checkout Payment Webhook',
      description: 'Verify payment signatures securely and trigger order confirmation emails.',
      projectId: ecomProj._id,
      assignedTo: alex._id,
      createdBy: daniel._id,
      priority: 'Urgent',
      status: 'TO DO',
      startDate: daysFromNow(0),
      dueDate: daysFromNow(3)
    }
  ]);

  // Sample comments for realistic task collaboration
  await Comment.create([
    {
      taskId: tasks[2]._id,
      userId: alex._id,
      message: 'Please make sure the form returns clear field-level validation messages.'
    },
    {
      taskId: tasks[2]._id,
      userId: priya._id,
      message: 'Working on it now! Email validation and rate limiting are wired up.'
    },
    {
      taskId: tasks[4]._id,
      userId: meera._id,
      message: 'Updated the notification icon assets in the shared Figma folder.'
    },
    {
      taskId: tasks[8]._id,
      userId: priya._id,
      message: 'Flagged as urgent since faculty reports go out this week.'
    }
  ]);

  // Sample notifications for demo user Alex Morgan
  await Notification.create([
    {
      userId: alex._id,
      message: 'Daniel Brooks assigned you to "Integrate Checkout Payment Webhook" in E-commerce Website.',
      type: 'task_assigned',
      relatedProjectId: ecomProj._id,
      relatedTaskId: tasks[12]._id,
      isRead: false
    },
    {
      userId: alex._id,
      message: 'Meera Nair completed "Design Hero Section & Brand System" in Website Development.',
      type: 'task_completed',
      relatedProjectId: webProj._id,
      relatedTaskId: tasks[0]._id,
      isRead: false
    },
    {
      userId: alex._id,
      message: 'Deadline alert: "Fix Gradebook CSV Export Bug" in Student Management System is overdue.',
      type: 'deadline_reminder',
      relatedProjectId: studentProj._id,
      relatedTaskId: tasks[8]._id,
      isRead: false
    },
    {
      userId: alex._id,
      message: 'Priya Sharma commented on "Integrate Contact Form & Email Alerts".',
      type: 'comment_added',
      relatedProjectId: webProj._id,
      relatedTaskId: tasks[2]._id,
      isRead: true
    }
  ]);

  return {
    seeded: true,
    counts: {
      users: users.length,
      projects: projects.length,
      tasks: tasks.length
    }
  };
};

// Allow standalone CLI execution: node config/seed.js
if (require.main === module) {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/taskflow';
  mongoose
    .connect(mongoUri)
    .then(async () => {
      console.log('Connected to MongoDB for seeding...');
      const forceFlag = process.argv.includes('--force');
      const result = await seedDatabase({ force: forceFlag });
      console.log('Seed result:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}

module.exports = seedDatabase;
