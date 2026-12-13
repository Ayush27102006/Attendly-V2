# Attendly
Personal attendance tracker for a Chitkara CSE student. Enter your portal totals once, then mark individual classes as present or absent. The weekly timetable is the original project's example schedule. Each account tracks one semester.

## Run in VS Code on Windows

1. Extract the ZIP into a new folder, then use File → Open Folder to open the inner Attendly folder containing package.json. Keep your earlier project folder as a backup.
2. Use Node.js 22.9 or newer and a running MySQL 8.4 server. Check Node in the integrated terminal with `node -v`. If the original Attendly is running on port 5000, stop it in its terminal with Ctrl+C.
3. In MySQL Workbench, connect to your local server. Choose File → Open SQL Script, open database/schema.sql and run the whole script using the lightning button. This creates an attendly database and four tables. It is safe to rerun. With the MySQL command-line client you can instead enter `SOURCE C:/full/path/to/Attendly/database/schema.sql` at the mysql> prompt.
4. In VS Code's terminal, run:
   
       copy .env.example .env

   Open .env in VS Code. Set DB_USER and DB_PASSWORD to your local MySQL credentials. Keep the real .env on your laptop.
5. Run these commands in the project folder:

       npm ci
       npm start

   If PowerShell blocks npm.ps1, use the terminal profile **Command Prompt**, or use npm.cmd in place of npm.
6. Open http://localhost:5000. Click **Create an Attendly account**, enter a roll number, name, semester, and a new password of at least eight characters. This creates a local personal tracker account. The roll number is self-reported.

## Two-minute evaluation demo

- On Attendance, add DBMS with 18 attended, 24 held, and the date on which you checked those totals. Use illustrative numbers or your own counts.
- Click Mark Present once. The dashboard shows 19/25 = 76%. In Bunk Calculator, select DBMS and set a 75% target. One missed class would put you below target, so the allowance is zero.
- Open Calendar and select the class date. The present mark is recorded there. Initial counts have no individual class dates. Correct totals replaces the running counts and leaves the dated marking history intact.
- Refresh or restart the app. Sign in to the same account and check the saved values. A new account starts empty.
- To inspect the database locally: SELECT code, attended, held, checked_on FROM attendly.subjects;

## How the code fits together

- client/ holds the original mobile-friendly interface plus registration, subject entry, corrections and marking.
- server/server.js serves the frontend and validates attendance requests. server/routes/auth.js verifies account passwords and session cookies. server/db.js connects to MySQL using mysql2.
- database/schema.sql defines students, sessions, subjects and class_marks. Marking a class updates both the totals and dated log in one transaction. A revision check prevents a repeated or outdated update from applying twice.
- The overall percentage uses total attended divided by total held across subjects. The default target is 75%.
- No university credentials are collected. Portal checks are manual. The existing public deployment has its own version and configuration.

## Common setup messages

- ECONNREFUSED: Start your MySQL service (usually MySQL84) in Windows Services and check DB_HOST and DB_PORT.
- ER_ACCESS_DENIED_ERROR: Verify the username and password in .env, then restart the Node server.
- ER_BAD_DB_ERROR or ER_NO_SUCH_TABLE: Run the whole schema.sql on the same MySQL instance.
- EADDRINUSE: Stop your earlier Attendly server with Ctrl+C or change PORT in .env and open that port in the browser.
