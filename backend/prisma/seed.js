import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Smart College Notebook database...');

  // 1. Seed Subscription Plans (Admin-configurable)
  const plans = [
    {
      name: 'Free',
      slug: 'free',
      priceInr: 0,
      monthlyCredits: 10,
      storageLimitMb: 250,
      featuresJson: {
        personalNotebook: true,
        sharedLibrary: true,
        pdfViewer: true,
        aiAssistant: false,
      },
    },
    {
      name: 'AI Student',
      slug: 'ai-student',
      priceInr: 49,
      monthlyCredits: 100,
      storageLimitMb: 2048,
      featuresJson: {
        personalNotebook: true,
        sharedLibrary: true,
        pdfViewer: true,
        aiAssistant: true,
        summaries: true,
        quizzes: true,
        flashcards: true,
      },
    },
    {
      name: 'AI Student Pro',
      slug: 'ai-student-pro',
      priceInr: 99,
      monthlyCredits: 300,
      storageLimitMb: 5120,
      featuresJson: {
        personalNotebook: true,
        sharedLibrary: true,
        pdfViewer: true,
        aiAssistant: true,
        summaries: true,
        quizzes: true,
        flashcards: true,
        pypAnalysis: true,
      },
    },
  ];

  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { slug: plan.slug },
      update: plan,
      create: plan,
    });
  }

  // 2. Seed Default Platform Settings (AI credit costs)
  const settings = [
    { settingKey: 'ai_cost_ask_pdf', settingVal: '1' },
    { settingKey: 'ai_cost_summarise', settingVal: '2' },
    { settingKey: 'ai_cost_generate_quiz', settingVal: '3' },
    { settingKey: 'ai_cost_generate_flashcards', settingVal: '2' },
    { settingKey: 'ai_cost_pyp_analysis', settingVal: '5' },
  ];

  for (const s of settings) {
    await prisma.platformSetting.upsert({
      where: { settingKey: s.settingKey },
      update: {},
      create: s,
    });
  }

  // 3. Seed Sample Colleges & Academic Structures (preserving college-specific syllabi)
  const collegeSpecs = [
    {
      name: 'Anna University - CEG Campus',
      shortCode: 'AU-CEG',
      location: 'Chennai, Tamil Nadu',
      website: 'https://www.annauniv.edu',
      departments: [
        {
          name: 'Computer Science and Engineering',
          code: 'CSE',
          programme: { name: 'B.E. Computer Science and Engineering', degreeType: 'B.E.', durationYears: 4 },
          course: { name: 'CSE Regular', code: 'CSE-R21' },
          subjects: [
            {
              semester: 4,
              name: 'Operating Systems',
              code: 'CS3451',
              units: ['Process Management & Scheduling', 'Deadlocks & Concurrency', 'Memory Management', 'File Systems & I/O', 'Virtualization & Linux'],
            },
            {
              semester: 5,
              name: 'Database Management Systems',
              code: 'CS3492',
              units: ['Relational Model & SQL', 'ER Modeling & Normalization', 'Transaction Management', 'Indexing & Query Optimization', 'NoSQL & Distributed DB'],
            },
          ],
        },
        {
          name: 'Electronics and Communication Engineering',
          code: 'ECE',
          programme: { name: 'B.E. Electronics and Communication', degreeType: 'B.E.', durationYears: 4 },
          course: { name: 'ECE Regular', code: 'ECE-R21' },
          subjects: [
            {
              semester: 3,
              name: 'Signals and Systems',
              code: 'EC3354',
              units: ['Classification of Signals', 'Fourier Series & Transform', 'Laplace Transform', 'Sampling & Z-Transform', 'LTI Systems'],
            },
          ],
        },
      ],
    },
    {
      name: 'National Institute of Technology Tiruchirappalli',
      shortCode: 'NITT',
      location: 'Tiruchirappalli, Tamil Nadu',
      website: 'https://www.nitt.edu',
      departments: [
        {
          name: 'Computer Science and Engineering',
          code: 'CSE',
          programme: { name: 'B.Tech Computer Science and Engineering', degreeType: 'B.Tech', durationYears: 4 },
          course: { name: 'CSE Honours Track', code: 'CSPC' },
          subjects: [
            {
              semester: 4,
              name: 'Operating Systems',
              code: 'CSPC42',
              units: ['OS Architecture & Processes', 'CPU Scheduling & Deadlock Prevention', 'Virtual Memory & Paging', 'Storage & File Systems'],
            },
            {
              semester: 4,
              name: 'Computer Networks',
              code: 'CSPC43',
              units: ['Physical & Data Link Layers', 'Routing & IP Addressing', 'Transport Layer TCP/UDP', 'Application Protocols'],
            },
          ],
        },
      ],
    },
  ];

  for (const cSpec of collegeSpecs) {
    const college = await prisma.college.upsert({
      where: { name: cSpec.name },
      update: { shortCode: cSpec.shortCode, location: cSpec.location, website: cSpec.website },
      create: {
        name: cSpec.name,
        shortCode: cSpec.shortCode,
        location: cSpec.location,
        website: cSpec.website,
        verificationStatus: 'VERIFIED',
      },
    });

    for (const dSpec of cSpec.departments) {
      const dept = await prisma.department.upsert({
        where: { collegeId_name: { collegeId: college.id, name: dSpec.name } },
        update: { code: dSpec.code },
        create: { collegeId: college.id, name: dSpec.name, code: dSpec.code },
      });

      const prog = await prisma.academicProgramme.upsert({
        where: {
          collegeId_departmentId_name: {
            collegeId: college.id,
            departmentId: dept.id,
            name: dSpec.programme.name,
          },
        },
        update: {},
        create: {
          collegeId: college.id,
          departmentId: dept.id,
          name: dSpec.programme.name,
          degreeType: dSpec.programme.degreeType,
          durationYears: dSpec.programme.durationYears,
        },
      });

      const course = await prisma.course.upsert({
        where: { programmeId_name: { programmeId: prog.id, name: dSpec.course.name } },
        update: {},
        create: {
          departmentId: dept.id,
          programmeId: prog.id,
          name: dSpec.course.name,
          code: dSpec.course.code,
        },
      });

      const syllabus = await prisma.syllabusVersion.upsert({
        where: { programmeId_effectiveYear: { programmeId: prog.id, effectiveYear: 2024 } },
        update: {},
        create: {
          collegeId: college.id,
          programmeId: prog.id,
          effectiveYear: 2024,
          title: `${college.shortCode} ${dSpec.code} Syllabus 2024`,
        },
      });

      for (let semNum = 1; semNum <= 8; semNum++) {
        await prisma.semester.upsert({
          where: { programmeId_number: { programmeId: prog.id, number: semNum } },
          update: {},
          create: { programmeId: prog.id, number: semNum, label: `Semester ${semNum}` },
        });
      }

      for (const sSpec of dSpec.subjects) {
        const sem = await prisma.semester.findUnique({
          where: { programmeId_number: { programmeId: prog.id, number: sSpec.semester } },
        });
        const existingSubject = await prisma.subject.findFirst({
          where: { courseId: course.id, semesterId: sem.id, name: sSpec.name },
        });
        const subject =
          existingSubject ||
          (await prisma.subject.create({
            data: {
              courseId: course.id,
              semesterId: sem.id,
              syllabusVersionId: syllabus.id,
              name: sSpec.name,
              code: sSpec.code,
            },
          }));

        for (let i = 0; i < sSpec.units.length; i++) {
          await prisma.subjectUnit.upsert({
            where: { subjectId_unitNumber: { subjectId: subject.id, unitNumber: i + 1 } },
            update: { title: sSpec.units[i] },
            create: {
              subjectId: subject.id,
              unitNumber: i + 1,
              title: sSpec.units[i],
            },
          });
        }
      }
    }
  }

  // 4. Optional initial Super Admin account if SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD are provided in env
  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const adminHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 12);
    await prisma.user.upsert({
      where: { email: process.env.SEED_ADMIN_EMAIL.toLowerCase() },
      update: {},
      create: {
        name: 'Platform Super Admin',
        email: process.env.SEED_ADMIN_EMAIL.toLowerCase(),
        passwordHash: adminHash,
        role: 'SUPER_ADMIN',
        emailVerified: true,
        aiCredits: 1000,
      },
    });
    console.log(`Seeded Super Admin: ${process.env.SEED_ADMIN_EMAIL}`);
  }

  console.log('Database seed complete.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
