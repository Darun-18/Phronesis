import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Phronesis database...');

  // 1. Seed one-time AI credit packages
  const plans = [
    {
      name: 'Free',
      slug: 'free',
      priceInr: 0,
      credits: 30,
      storageLimitMb: 250,
      featuresJson: {
        personalNotebook: true,
        sharedLibrary: true,
        pdfViewer: true,
        aiAssistant: true,
        signupBonus: true,
        oneTimeCredits: true,
      },
    },
    {
      name: 'AI Student',
      slug: 'ai-student',
      priceInr: 49,
      credits: 100,
      storageLimitMb: 2048,
      featuresJson: {
        personalNotebook: true,
        sharedLibrary: true,
        pdfViewer: true,
        aiAssistant: true,
        summaries: true,
        quizzes: true,
        flashcards: true,
        oneTimeCredits: true,
      },
    },
    {
      name: 'AI Student Pro',
      slug: 'ai-student-pro',
      priceInr: 99,
      credits: 300,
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
        oneTimeCredits: true,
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

  // 2. Seed default AI credit costs
  const settings = [
    { settingKey: 'ai_cost_ask_pdf', settingVal: '1' },
    { settingKey: 'ai_cost_summarise', settingVal: '2' },
    { settingKey: 'ai_cost_generate_quiz', settingVal: '3' },
    { settingKey: 'ai_cost_generate_flashcards', settingVal: '2' },
    { settingKey: 'ai_cost_pyp_analysis', settingVal: '5' },
  ];

  for (const setting of settings) {
    await prisma.platformSetting.upsert({
      where: { settingKey: setting.settingKey },
      update: {},
      create: setting,
    });
  }

  // 3. Seed sample colleges and academic structures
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
          programme: {
            name: 'B.E. Computer Science and Engineering',
            degreeType: 'B.E.',
            durationYears: 4,
          },
          course: {
            name: 'CSE Regular',
            code: 'CSE-R21',
          },
          subjects: [
            {
              semester: 4,
              name: 'Operating Systems',
              code: 'CS3451',
              units: [
                'Process Management & Scheduling',
                'Deadlocks & Concurrency',
                'Memory Management',
                'File Systems & I/O',
                'Virtualization & Linux',
              ],
            },
            {
              semester: 5,
              name: 'Database Management Systems',
              code: 'CS3492',
              units: [
                'Relational Model & SQL',
                'ER Modeling & Normalization',
                'Transaction Management',
                'Indexing & Query Optimization',
                'NoSQL & Distributed DB',
              ],
            },
          ],
        },
        {
          name: 'Electronics and Communication Engineering',
          code: 'ECE',
          programme: {
            name: 'B.E. Electronics and Communication',
            degreeType: 'B.E.',
            durationYears: 4,
          },
          course: {
            name: 'ECE Regular',
            code: 'ECE-R21',
          },
          subjects: [
            {
              semester: 3,
              name: 'Signals and Systems',
              code: 'EC3354',
              units: [
                'Classification of Signals',
                'Fourier Series & Transform',
                'Laplace Transform',
                'Sampling & Z-Transform',
                'LTI Systems',
              ],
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
          programme: {
            name: 'B.Tech Computer Science and Engineering',
            degreeType: 'B.Tech',
            durationYears: 4,
          },
          course: {
            name: 'CSE Honours Track',
            code: 'CSPC',
          },
          subjects: [
            {
              semester: 4,
              name: 'Operating Systems',
              code: 'CSPC42',
              units: [
                'OS Architecture & Processes',
                'CPU Scheduling & Deadlock Prevention',
                'Virtual Memory & Paging',
                'Storage & File Systems',
              ],
            },
            {
              semester: 4,
              name: 'Computer Networks',
              code: 'CSPC43',
              units: [
                'Physical & Data Link Layers',
                'Routing & IP Addressing',
                'Transport Layer TCP/UDP',
                'Application Protocols',
              ],
            },
          ],
        },
      ],
    },
  ];

  for (const collegeSpec of collegeSpecs) {
    const college = await prisma.college.upsert({
      where: { name: collegeSpec.name },
      update: {
        shortCode: collegeSpec.shortCode,
        location: collegeSpec.location,
        website: collegeSpec.website,
      },
      create: {
        name: collegeSpec.name,
        shortCode: collegeSpec.shortCode,
        location: collegeSpec.location,
        website: collegeSpec.website,
        verificationStatus: 'VERIFIED',
      },
    });

    for (const departmentSpec of collegeSpec.departments) {
      const department = await prisma.department.upsert({
        where: {
          collegeId_name: {
            collegeId: college.id,
            name: departmentSpec.name,
          },
        },
        update: {
          code: departmentSpec.code,
        },
        create: {
          collegeId: college.id,
          name: departmentSpec.name,
          code: departmentSpec.code,
        },
      });

      const programme = await prisma.academicProgramme.upsert({
        where: {
          collegeId_departmentId_name: {
            collegeId: college.id,
            departmentId: department.id,
            name: departmentSpec.programme.name,
          },
        },
        update: {},
        create: {
          collegeId: college.id,
          departmentId: department.id,
          name: departmentSpec.programme.name,
          degreeType: departmentSpec.programme.degreeType,
          durationYears: departmentSpec.programme.durationYears,
        },
      });

      const course = await prisma.course.upsert({
        where: {
          programmeId_name: {
            programmeId: programme.id,
            name: departmentSpec.course.name,
          },
        },
        update: {},
        create: {
          departmentId: department.id,
          programmeId: programme.id,
          name: departmentSpec.course.name,
          code: departmentSpec.course.code,
        },
      });

      const syllabus = await prisma.syllabusVersion.upsert({
        where: {
          programmeId_effectiveYear: {
            programmeId: programme.id,
            effectiveYear: 2024,
          },
        },
        update: {},
        create: {
          collegeId: college.id,
          programmeId: programme.id,
          effectiveYear: 2024,
          title: `${college.shortCode} ${departmentSpec.code} Syllabus 2024`,
        },
      });

      // Create all eight semesters.
      for (let semesterNumber = 1; semesterNumber <= 8; semesterNumber++) {
        await prisma.semester.upsert({
          where: {
            programmeId_number: {
              programmeId: programme.id,
              number: semesterNumber,
            },
          },
          update: {},
          create: {
            programmeId: programme.id,
            number: semesterNumber,
            label: `Semester ${semesterNumber}`,
          },
        });
      }

      // Seed subjects and units.
      for (const subjectSpec of departmentSpec.subjects) {
        const semester = await prisma.semester.findUnique({
          where: {
            programmeId_number: {
              programmeId: programme.id,
              number: subjectSpec.semester,
            },
          },
        });

        if (!semester) {
          throw new Error(
            `Semester ${subjectSpec.semester} not found for ${programme.name}`
          );
        }

        const existingSubject = await prisma.subject.findFirst({
          where: {
            courseId: course.id,
            semesterId: semester.id,
            name: subjectSpec.name,
          },
        });

        const subject =
          existingSubject ||
          (await prisma.subject.create({
            data: {
              courseId: course.id,
              semesterId: semester.id,
              syllabusVersionId: syllabus.id,
              name: subjectSpec.name,
              code: subjectSpec.code,
            },
          }));

        for (let i = 0; i < subjectSpec.units.length; i++) {
          await prisma.subjectUnit.upsert({
            where: {
              subjectId_unitNumber: {
                subjectId: subject.id,
                unitNumber: i + 1,
              },
            },
            update: {
              title: subjectSpec.units[i],
            },
            create: {
              subjectId: subject.id,
              unitNumber: i + 1,
              title: subjectSpec.units[i],
            },
          });
        }
      }
    }
  }

  // 4. Optional initial Super Admin
  if (
    process.env.SEED_ADMIN_EMAIL &&
    process.env.SEED_ADMIN_PASSWORD
  ) {
    const adminEmail = process.env.SEED_ADMIN_EMAIL.toLowerCase();

    const adminHash = await bcrypt.hash(
      process.env.SEED_ADMIN_PASSWORD,
      12
    );

    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        name: 'Platform Super Admin',
        email: adminEmail,
        passwordHash: adminHash,
        role: 'SUPER_ADMIN',
        emailVerified: true,
        aiCredits: 1000,
      },
    });

    console.log(`Seeded Super Admin: ${adminEmail}`);
  }

  console.log('Database seed complete.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });