-- Additive migration 004: Initial verified portfolio content migration
-- Idempotent and non-destructive: uses ON CONFLICT DO NOTHING so re-running
-- never overwrites administrator edits made through /admin.
-- Metadata matches app/data/portfolio.js faithfully (no assumed project_status values).
-- Certificates table is intentionally left empty until genuine certificates are uploaded.

-- 1. Centralized Technologies Catalog (14 verified Homepage tools + 15 project stack technologies)
insert into public.technologies (name, slug, category, icon_name, color, is_published, sort_order)
values
  ('Dart', 'dart', 'Mobile & Workflow', 'dart', '#0175C2', true, 1),
  ('Flutter', 'flutter', 'Mobile & Workflow', 'flutter', '#02569B', true, 2),
  ('HTML5', 'html5', 'Frontend & UI', 'html5', '#E34F26', true, 3),
  ('CSS3', 'css3', 'Frontend & UI', 'css3', '#663399', true, 4),
  ('JavaScript', 'javascript', 'Frontend & UI', 'javascript', '#F7DF1E', true, 5),
  ('PHP', 'php', 'Backend & Data', 'php', '#777BB4', true, 6),
  ('Laravel', 'laravel', 'Backend & Data', 'laravel', '#FF2D20', true, 7),
  ('Node.js', 'nodejs', 'Backend & Data', 'nodedotjs', '#5FA04E', true, 8),
  ('Bootstrap', 'bootstrap', 'Frontend & UI', 'bootstrap', '#7952B3', true, 9),
  ('Figma', 'figma', 'Frontend & UI', 'figma', '#F24E1E', true, 10),
  ('MySQL', 'mysql', 'Backend & Data', 'mysql', '#4479A1', true, 11),
  ('Web3.js', 'web3js', 'Backend & Data', 'web3dotjs', '#F16822', true, 12),
  ('Git', 'git', 'Mobile & Workflow', 'git', '#F05032', true, 13),
  ('GitHub', 'github', 'Mobile & Workflow', 'github', '#181717', true, 14),
  -- Additional verified project stack technologies (kept is_published = false for Homepage showcase,
  -- readable publicly via RLS whenever linked to a published project in project_technologies)
  ('Vue 3', 'vue-3', 'Frontend & UI', 'vuedotjs', '#4FC08D', false, 15),
  ('React 19', 'react-19', 'Frontend & UI', 'react', '#61DAFB', false, 16),
  ('Vite', 'vite', 'Frontend & UI', 'vite', '#646CFF', false, 17),
  ('Tailwind CSS v4', 'tailwind-css-v4', 'Frontend & UI', 'tailwindcss', '#06B6D4', false, 18),
  ('Firebase', 'firebase', 'Backend & Data', 'firebase', '#DD2C00', false, 19),
  ('Provider', 'provider', 'Mobile & Workflow', null, null, false, 20),
  ('REST API', 'rest-api', 'Backend & Data', null, null, false, 21),
  ('Laravel 12', 'laravel-12', 'Backend & Data', 'laravel', '#FF2D20', false, 22),
  ('AdminLTE', 'adminlte', 'Frontend & UI', null, null, false, 23),
  ('Laravel Excel', 'laravel-excel', 'Backend & Data', null, null, false, 24),
  ('Lottie', 'lottie', 'Mobile & Workflow', null, null, false, 25),
  ('Laravel Breeze', 'laravel-breeze', 'Backend & Data', 'laravel', '#FF2D20', false, 26),
  ('Filament 3', 'filament-3', 'Backend & Data', null, null, false, 27),
  ('Native PHP', 'native-php', 'Backend & Data', 'php', '#777BB4', false, 28),
  ('PhpSpreadsheet', 'phpspreadsheet', 'Backend & Data', null, null, false, 29)
on conflict (slug) do nothing;

-- 2. All 11 Verified Projects (3 original + 8 selected GitHub repositories; excludes current portfolio repo)
insert into public.projects (
  title, slug, short_description, description,
  thumbnail_url, cover_path, image_alt, image_width, image_height,
  category, category_label, project_status, technologies,
  github_url, demo_url, live_url,
  is_featured, is_published, sort_order
) values
  (
    'Tracker.io',
    'tracker-io',
    'An expense tracker interface based on a Dicoding beginner front-end starter project.',
    'An expense tracker interface based on a Dicoding beginner front-end starter project.',
    '/images/projects/tracker-io.png',
    '/images/projects/tracker-io.png',
    'Tracker.io income and expense dashboard screenshot',
    1348, 629,
    'Web App', 'Web App', null,
    array['HTML5', 'CSS3', 'JavaScript'],
    'https://github.com/hafizhmaulanayusuf6-gif/tugas_akhir_FrondEnd_dicoding',
    'https://hafizhmaulanayusuf6-gif.github.io/tugas_akhir_FrondEnd_dicoding/',
    'https://hafizhmaulanayusuf6-gif.github.io/tugas_akhir_FrondEnd_dicoding/',
    true, true, 1
  ),
  (
    'Landing Page GadgetFix',
    'gadgetfix',
    'A landing page concept for a phone repair service.',
    'A landing page concept for a phone repair service.',
    '/images/projects/gadgetfix.png',
    '/images/projects/gadgetfix.png',
    'GadgetFix phone repair service landing page screenshot',
    1350, 630,
    'Landing Page', 'Landing Page', null,
    array['HTML5', 'CSS3'],
    'https://github.com/hafizhmaulanayusuf6-gif/LandingPage_Gadgetfix',
    null, null,
    true, true, 2
  ),
  (
    'Web Portfolio',
    'personal-portfolio',
    'A personal portfolio page with an introduction, technology list, and selected projects.',
    'A personal portfolio page with an introduction, technology list, and selected projects.',
    '/images/projects/portfolio-legacy.png',
    '/images/projects/portfolio-legacy.png',
    'Screenshot of the previous personal portfolio website',
    1348, 630,
    'Portfolio', 'Portfolio', null,
    array['HTML5', 'CSS3', 'JavaScript'],
    'https://github.com/hafizhmaulanayusuf6-gif/tgsAkhirDicoding_profile',
    'https://hafizh-dev.netlify.app/',
    'https://hafizh-dev.netlify.app/',
    true, true, 3
  ),
  (
    'Plasvora App',
    'plasvora-app',
    'A mobile prototype helping users discover plastic reuse opportunities and connect material owners with communities, artisans, and schools.',
    'A mobile prototype helping users discover plastic reuse opportunities and connect material owners with communities, artisans, and schools.',
    null, null,
    'Plasvora App mobile interface preview',
    1280, 800,
    'Mobile Application', 'Mobile Application', 'Prototype',
    array['Flutter', 'Dart', 'Provider', 'REST API'],
    'https://github.com/hafizhmaulanayusuf6-gif/Plasvora_app',
    null, null,
    true, true, 4
  ),
  (
    'Plasvora Landing Page',
    'plasvora-landing',
    'A static landing page introducing the Plasvora plastic reuse initiative through product information, education, and an overview of the app.',
    'A static landing page introducing the Plasvora plastic reuse initiative through product information, education, and an overview of the app.',
    null, null,
    'Plasvora Landing Page website preview',
    1280, 800,
    'Landing Page', 'Web Development / Landing Page', 'Static Web',
    array['Vue 3', 'JavaScript', 'Vite', 'Tailwind CSS v4'],
    'https://github.com/hafizhmaulanayusuf6-gif/LandingPage_Plasvora_v2',
    'https://plasvora.vercel.app/',
    'https://plasvora.vercel.app/',
    true, true, 5
  ),
  (
    'ZieMarket',
    'ziemarket',
    'A role-based web management app for admin and cashier workflows covering products, categories, orders, transaction history, reports, and Excel export.',
    'A role-based web management app for admin and cashier workflows covering products, categories, orders, transaction history, reports, and Excel export.',
    null, null,
    'ZieMarket management dashboard preview',
    1280, 800,
    'Management & POS', 'Web Development / Management System', null,
    array['Laravel 12', 'PHP', 'MySQL', 'Bootstrap', 'AdminLTE', 'Laravel Excel'],
    'https://github.com/hafizhmaulanayusuf6-gif/tugas_laravel',
    null, null,
    false, true, 6
  ),
  (
    'ZieSocial',
    'ziesocial',
    'A Flutter social media application featuring feeds, posts, stories, user profiles, search, follow actions, saved posts, and messaging.',
    'A Flutter social media application featuring feeds, posts, stories, user profiles, search, follow actions, saved posts, and messaging.',
    null, null,
    'ZieSocial Flutter application preview',
    1280, 800,
    'Mobile Application', 'Mobile Application / Social Media', null,
    array['Flutter', 'Dart', 'Provider', 'Firebase', 'REST API', 'Lottie'],
    'https://github.com/hafizhmaulanayusuf6-gif/Ui_ZieSocial',
    null, null,
    true, true, 7
  ),
  (
    'POS Kasir',
    'pos-kasir',
    'A point of sale system for store operations with admin and cashier dashboards, product and category management, transactions, receipts, employees, and Excel import/export.',
    'A point of sale system for store operations with admin and cashier dashboards, product and category management, transactions, receipts, employees, and Excel import/export.',
    null, null,
    'POS Kasir point of sale interface preview',
    1280, 800,
    'Management & POS', 'Web Development / Point of Sale', null,
    array['Laravel 12', 'PHP', 'MySQL', 'Laravel Breeze', 'Laravel Excel'],
    'https://github.com/hafizhmaulanayusuf6-gif/POS-kasir',
    null, null,
    false, true, 8
  ),
  (
    'Kedai Senja',
    'kedai-senja',
    'A cafe management web application supporting customer orders, table reservations, menu administration, and cashier payment workflows.',
    'A cafe management web application supporting customer orders, table reservations, menu administration, and cashier payment workflows.',
    null, null,
    'Kedai Senja restaurant management preview',
    1280, 800,
    'Management & POS', 'Web Development / Restaurant Management', null,
    array['Laravel 12', 'PHP', 'MySQL', 'Filament 3'],
    'https://github.com/hafizhmaulanayusuf6-gif/kedai_senja',
    null, null,
    true, true, 9
  ),
  (
    'Buku Tamu',
    'buku-tamu',
    'A web-based guestbook management application featuring multi-user authentication, guest records, user account administration, and Excel report export.',
    'A web-based guestbook management application featuring multi-user authentication, guest records, user account administration, and Excel report export.',
    null, null,
    'Buku Tamu web application preview',
    1280, 800,
    'Management & POS', 'Web Development / Management System', null,
    array['Native PHP', 'MySQL', 'Bootstrap', 'PhpSpreadsheet'],
    'https://github.com/hafizhmaulanayusuf6-gif/crud_BukuTamu',
    null, null,
    false, true, 10
  ),
  (
    'Personal Notes',
    'personal-notes',
    'A personal note-taking web app for creating, deleting, archiving, restoring, and searching notes by title or body content.',
    'A personal note-taking web app for creating, deleting, archiving, restoring, and searching notes by title or body content.',
    null, null,
    'Personal Notes React application preview',
    1280, 800,
    'Web App', 'Web Development / Productivity Application', null,
    array['React 19', 'JavaScript', 'Vite'],
    'https://github.com/hafizhmaulanayusuf6-gif/SubmissionReactDicoding',
    'https://app-personal-notes.netlify.app/',
    'https://app-personal-notes.netlify.app/',
    false, true, 11
  )
on conflict (slug) do nothing;

-- 3. Link projects to centralized technologies via project_technologies (44 verified pairs)
with pairs(project_slug, tech_slug) as (
  values
    ('tracker-io', 'html5'), ('tracker-io', 'css3'), ('tracker-io', 'javascript'),
    ('gadgetfix', 'html5'), ('gadgetfix', 'css3'),
    ('personal-portfolio', 'html5'), ('personal-portfolio', 'css3'), ('personal-portfolio', 'javascript'),
    ('plasvora-app', 'flutter'), ('plasvora-app', 'dart'), ('plasvora-app', 'provider'), ('plasvora-app', 'rest-api'),
    ('plasvora-landing', 'vue-3'), ('plasvora-landing', 'javascript'), ('plasvora-landing', 'vite'), ('plasvora-landing', 'tailwind-css-v4'),
    ('ziemarket', 'laravel-12'), ('ziemarket', 'php'), ('ziemarket', 'mysql'), ('ziemarket', 'bootstrap'), ('ziemarket', 'adminlte'), ('ziemarket', 'laravel-excel'),
    ('ziesocial', 'flutter'), ('ziesocial', 'dart'), ('ziesocial', 'provider'), ('ziesocial', 'firebase'), ('ziesocial', 'rest-api'), ('ziesocial', 'lottie'),
    ('pos-kasir', 'laravel-12'), ('pos-kasir', 'php'), ('pos-kasir', 'mysql'), ('pos-kasir', 'laravel-breeze'), ('pos-kasir', 'laravel-excel'),
    ('kedai-senja', 'laravel-12'), ('kedai-senja', 'php'), ('kedai-senja', 'mysql'), ('kedai-senja', 'filament-3'),
    ('buku-tamu', 'native-php'), ('buku-tamu', 'mysql'), ('buku-tamu', 'bootstrap'), ('buku-tamu', 'phpspreadsheet'),
    ('personal-notes', 'react-19'), ('personal-notes', 'javascript'), ('personal-notes', 'vite')
)
insert into public.project_technologies (project_id, technology_id)
select p.id, t.id
from pairs
join public.projects p on p.slug = pairs.project_slug
join public.technologies t on t.slug = pairs.tech_slug
on conflict (project_id, technology_id) do nothing;

-- 4. Broader Skills (competencies distinct from individual technologies; no invented scores)
insert into public.skills (name, category, description, icon_name, sort_order, is_visible, is_published)
values
  ('Responsive Front-End Interfaces', 'Frontend Development', 'Building clean, accessible layouts and interactive web pages with semantic HTML, CSS, JavaScript, and Vue.', null, 1, true, true),
  ('Web Management & CRUD Systems', 'Backend Development', 'Developing role-based dashboards, relational MySQL schemas, and reporting flows in PHP and Laravel.', null, 2, true, true),
  ('Cross-Platform Mobile UI', 'Mobile Development', 'Prototyping mobile feeds, navigation, and REST API state flows in Flutter and Dart.', null, 3, true, true),
  ('Version Control & Collaboration', 'Development Workflow', 'Managing source history, feature branches, and repository documentation with Git and GitHub.', null, 4, true, true)
on conflict (name) do nothing;

-- 5. Verified Homepage Experiences
insert into public.experiences (
  slug, title, organization, description,
  start_date, end_date, is_current, location,
  is_published, sort_order
) values
  (
    'software-development-student',
    'Software development student',
    'Learning through hands-on practice',
    'Building small projects while learning software development and front-end fundamentals.',
    null, null, true, 'Cianjur, Indonesia',
    true, 1
  ),
  (
    'web-development-learning',
    'Web development learning',
    'Dicoding coursework and submissions',
    'Practicing web interfaces with HTML, CSS, and JavaScript through course projects.',
    null, null, false, 'Cianjur, Indonesia',
    true, 2
  )
on conflict (slug) do nothing;
