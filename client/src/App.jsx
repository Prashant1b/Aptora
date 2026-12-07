import {
  BarChart3,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FilePlus2,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  PlayCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Upload,
  Users,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { api } from "./api";

const adminNavItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "builder", label: "Test Builder", icon: FilePlus2 },
  { id: "bank", label: "Question Bank", icon: LibraryBig },
  { id: "colleges", label: "Colleges", icon: Building2 },
  { id: "results", label: "Results", icon: BarChart3 },
];

const studentNavItems = [
  { id: "studentHome", label: "My Tests", icon: PlayCircle },
];

function normalizeQuestion(question) {
  return {
    ...question,
    id: question._id || question.id,
  };
}

function normalizeTest(test) {
  return {
    ...test,
    id: test._id || test.id,
    questions: (test.questions || []).map((item) => {
      const question = item.question || item;
      return {
        ...question,
        id: question._id || question.id,
        points: item.points || question.points || 1,
      };
    }),
    eligibleGroups: test.eligibleGroups || [],
    visibleToAll: Boolean(test.visibleToAll),
    attempts: test.attempts || 0,
    averageScore: test.averageScore || 0,
    startsAtLabel: test.startsAt ? new Date(test.startsAt).toLocaleString() : "Scheduled",
  };
}

function normalizeAttempt(attempt) {
  return {
    id: attempt._id || attempt.id,
    testId: attempt.test?._id || attempt.test?.id || attempt.test,
    name: attempt.studentName || "Student",
    email: attempt.studentEmail || "No email",
    institution: attempt.studentInstitution || "Not saved",
    group: attempt.studentGroup || "",
    test: attempt.test?.title || "Test",
    score: attempt.score || 0,
    maxScore: attempt.maxScore || 0,
    percent: Math.round(((attempt.score || 0) / Math.max(attempt.maxScore || 1, 1)) * 100),
    review: attempt.status || "submitted",
    isRevoked: Boolean(attempt.isRevoked),
    proctoring: attempt.proctoring || { tabSwitches: 0, fullscreenExited: 0, reason: "manual" },
    violationCount:
      (attempt.proctoring?.tabSwitches || 0) + (attempt.proctoring?.fullscreenExited || 0),
    answers: (attempt.answers || []).map((answer) => ({
      question: answer.question?.prompt || "Question",
      response: answer.response || "",
      correctAnswer: answer.question?.correctAnswer,
      isCorrect: answer.isCorrect,
      awardedPoints: answer.awardedPoints || 0,
      points: answer.question?.points || 0,
    })),
  };
}

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeView, setActiveView] = useState("dashboard");
  const [questions, setQuestions] = useState([]);
  const [tests, setTests] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [selectedTestId, setSelectedTestId] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [lastScore, setLastScore] = useState(null);
  const [proctoring, setProctoring] = useState({ tabSwitches: 0, fullscreenExited: 0 });
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");

  useEffect(() => {
    async function restoreSession() {
      try {
        const response = await api.get("/auth/me");
        const user = response.data.user;
        setCurrentUser(user);
        setActiveView(user.role === "admin" ? "dashboard" : "studentHome");
      } catch {
        setCurrentUser(null);
      } finally {
        setAuthChecking(false);
      }
    }

    restoreSession();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    async function loadDashboardData() {
      setLoadingData(true);
      setDataError("");

      try {
        const [testsResponse, questionsResponse, attemptsResponse] = await Promise.all([
          api.get("/tests"),
          api.get("/questions"),
          api.get("/attempts"),
        ]);
        setTests(testsResponse.data.map(normalizeTest));
        setQuestions(questionsResponse.data.map(normalizeQuestion));
        setAttempts(attemptsResponse.data.map(normalizeAttempt));
        if (currentUser.role === "admin") {
          const collegesResponse = await api.get("/colleges");
          setColleges(collegesResponse.data);
        }
      } catch (error) {
        setDataError(error.response?.data?.message || "Could not load data from database");
      } finally {
        setLoadingData(false);
      }
    }

    loadDashboardData();
  }, [currentUser]);

  const assignedTests = useMemo(() => {
    if (!currentUser || currentUser.role !== "student") return [];

    return tests.filter((test) => {
      if (test.visibleToAll) return ["active", "scheduled"].includes(test.status);
      const sameInstitution = test.institution === currentUser.institution;
      const sameGroup = !test.eligibleGroups.length || test.eligibleGroups.includes(currentUser.group);
      return sameInstitution && sameGroup && ["active", "scheduled"].includes(test.status);
    });
  }, [currentUser, tests]);

  const attemptedTestIds = useMemo(() => {
    if (!currentUser) return new Set();
    return new Set(
      attempts
        .filter((attempt) => attempt.email === currentUser.email && !attempt.isRevoked)
        .map((attempt) => attempt.testId)
        .filter(Boolean)
    );
  }, [attempts, currentUser]);

  const selectedTest = tests.find((test) => test.id === selectedTestId) || null;

  const stats = useMemo(() => {
    const attempts = tests.reduce((total, test) => total + test.attempts, 0);
    const avg = Math.round(
      tests.reduce((total, test) => total + test.averageScore, 0) / Math.max(tests.length, 1)
    );

    return {
      tests: tests.length,
      questions: questions.length,
      attempts,
      average: avg,
    };
  }, [questions.length, tests]);

  async function handleLogin(credentials, mode) {
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const response = await api.post(endpoint, credentials);
      const user = response.data.user;

      setCurrentUser(user);
      setActiveView(user.role === "admin" ? "dashboard" : "studentHome");
      setSelectedTestId(null);
      setSelectedAnswers({});
      setLastScore(null);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        message: error.response?.data?.message || "Request failed. Check DB credentials.",
      };
    }
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
    } catch {
      // UI logout should still happen if the server cookie is already gone.
    }
    setCurrentUser(null);
    setActiveView("dashboard");
    setTests([]);
    setQuestions([]);
    setAttempts([]);
    setColleges([]);
    setSelectedAnswers({});
    setLastScore(null);
    setProctoring({ tabSwitches: 0, fullscreenExited: 0 });
  }

  async function addQuestion(questionPayload) {
    const response = await api.post("/questions", questionPayload);
    const next = normalizeQuestion(response.data);
    setQuestions([next, ...questions]);
    return next;
  }

  async function addSampleQuestion() {
    await addQuestion({
      type: "mcq",
      category: "Quantitative Aptitude",
      difficulty: "medium",
      prompt: "A shopkeeper marks an item 25% above cost and gives a 10% discount. What is the profit percentage?",
      options: ["10%", "12.5%", "15%", "17.5%"],
      correctAnswer: "12.5%",
      points: 2,
    });
  }

  async function publishTest(payload) {
    const response = await api.post("/tests", payload);
    const nextTest = normalizeTest(response.data);
    setTests([nextTest, ...tests]);
    const questionsResponse = await api.get("/questions");
    setQuestions(questionsResponse.data.map(normalizeQuestion));
    setActiveView("dashboard");
  }

  async function addCollege(payload) {
    const response = await api.post("/colleges", payload);
    const next = response.data;
    setColleges((current) => [next, ...current.filter((college) => college._id !== next._id)]);
  }

  async function allowRetake(attemptId) {
    const response = await api.patch(`/attempts/${attemptId}/revoke`, {
      revokedBy: currentUser?.email || currentUser?.name || "admin",
      reason: "Violation revoked. Retake allowed.",
    });
    const updatedAttempt = normalizeAttempt(response.data);
    setAttempts((current) =>
      current.map((attempt) => (attempt.id === updatedAttempt.id ? updatedAttempt : attempt))
    );
    return updatedAttempt;
  }

  function startTest(test) {
    if (attemptedTestIds.has(test.id)) return;
    setSelectedTestId(test.id);
    setSelectedAnswers({});
    setLastScore(null);
    setProctoring({ tabSwitches: 0, fullscreenExited: 0 });
    setActiveView("exam");
  }

  async function submitExam(reason = "manual") {
    if (!selectedTest) return;
    try {
      const response = await api.post("/attempts", {
        testId: selectedTest.id,
        studentName: currentUser.name,
        studentEmail: currentUser.email,
        studentInstitution: currentUser.institution,
        studentGroup: currentUser.group,
        responses: selectedTest.questions.map((question) => ({
          question: question.id,
          response: selectedAnswers[question.id] || "",
        })),
        proctoring: {
          ...proctoring,
          reason,
        },
      });
      const attempt = normalizeAttempt(response.data);
      setAttempts([attempt, ...attempts]);
      setSelectedTestId(null);
      setSelectedAnswers({});
      setLastScore(null);
      setActiveView("studentHome");
    } catch (error) {
      setDataError(error.response?.data?.message || "Could not submit test");
      setActiveView("studentHome");
    }
  }

  if (authChecking) {
    return <main className="authPage" />;
  }

  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const navItems = currentUser.role === "admin" ? adminNavItems : studentNavItems;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandMark">
            <GraduationCap size={21} />
          </div>
          <div>
            <strong>Aptora</strong>
            <span>{currentUser.role === "admin" ? "Admin console" : "Student portal"}</span>
          </div>
        </div>

        <div className="userBadge">
          <strong>{currentUser.name}</strong>
          <span>{currentUser.institution}</span>
          <span>{currentUser.group}</span>
        </div>

        <nav className="navList">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                className={activeView === item.id ? "active" : ""}
                key={item.id}
                onClick={() => setActiveView(item.id)}
                title={item.label}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <button className="logoutButton" onClick={logout}>
          <LogOut size={17} />
          Logout
        </button>
      </aside>

      <main className="main">
        <Topbar currentUser={currentUser} />
        {dataError && <div className="formError">{dataError}</div>}
        {loadingData && <div className="loadingBar">Loading database data...</div>}
        {currentUser.role === "admin" && activeView === "dashboard" && (
          <Dashboard stats={stats} tests={tests} />
        )}
        {currentUser.role === "admin" && activeView === "builder" && (
          <Builder questions={questions} colleges={colleges} onPublish={publishTest} />
        )}
        {currentUser.role === "admin" && activeView === "bank" && (
          <QuestionBank questions={questions} onAdd={addSampleQuestion} onCreate={addQuestion} />
        )}
        {currentUser.role === "admin" && activeView === "colleges" && (
          <CollegeManager colleges={colleges} onAdd={addCollege} />
        )}
        {currentUser.role === "admin" && activeView === "results" && (
          <Results attempts={attempts} tests={tests} onAllowRetake={allowRetake} />
        )}
        {currentUser.role === "student" && activeView === "studentHome" && (
          <StudentHome
            user={currentUser}
            tests={assignedTests}
            attemptedTestIds={attemptedTestIds}
            attempts={attempts}
            onStart={startTest}
          />
        )}
        {currentUser.role === "student" && activeView === "exam" && (
          <StudentExam
            test={selectedTest}
            selectedAnswers={selectedAnswers}
            setSelectedAnswers={setSelectedAnswers}
            onSubmit={submitExam}
            lastScore={lastScore}
            canAttempt={
              assignedTests.some((test) => test.id === selectedTest?.id) &&
              !attemptedTestIds.has(selectedTest?.id)
            }
            proctoring={proctoring}
            setProctoring={setProctoring}
          />
        )}
      </main>
    </div>
  );
}

function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [credentials, setCredentials] = useState({
    name: "",
    email: "",
    password: "",
    institution: "",
    group: "",
    role: "student",
    otp: "",
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    const result = await onLogin(credentials, mode);
    if (!result.ok) setError(result.message);
    setSubmitting(false);
  }

  async function sendSignupOtp() {
    const email = credentials.email.trim();
    if (!email) {
      setError("Enter email before requesting OTP");
      return;
    }

    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      await api.post("/auth/send-otp", { email, purpose: "signup" });
      setNotice("OTP sent to your email. It is valid for 5 minutes.");
    } catch (error) {
      setError(error.response?.data?.message || "Could not send OTP");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="authPage">
      <section className="authPanel">
        <div className="brand authBrand">
          <div className="brandMark">
            <GraduationCap size={21} />
          </div>
          <div>
            <strong>Aptora</strong>
            <span>Aptitude test platform</span>
          </div>
        </div>
        <p className="eyebrow">Secure access</p>
        <h1>{mode === "login" ? "Login to continue" : "Create student account"}</h1>
        <p className="authCopy">Access your aptitude test workspace.</p>

        <form className="authForm" onSubmit={submit}>
          {mode === "register" && (
            <>
              <label>
                Full name
                <input
                  value={credentials.name}
                  onChange={(event) => setCredentials({ ...credentials, name: event.target.value })}
                />
              </label>
              <label>
                College or school
                <input
                  value={credentials.institution}
                  onChange={(event) =>
                    setCredentials({ ...credentials, institution: event.target.value })
                  }
                />
              </label>
              <label>
                Class, batch, or group
                <input
                  value={credentials.group}
                  onChange={(event) => setCredentials({ ...credentials, group: event.target.value })}
                />
              </label>
            </>
          )}
          <label>
            Email
            <input
              value={credentials.email}
              onChange={(event) => setCredentials({ ...credentials, email: event.target.value })}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={credentials.password}
              onChange={(event) => setCredentials({ ...credentials, password: event.target.value })}
            />
          </label>
          {mode === "register" && (
            <label>
              Email OTP
              <div className="otpRow">
                <input
                  value={credentials.otp}
                  onChange={(event) => setCredentials({ ...credentials, otp: event.target.value })}
                  placeholder="6 digit code"
                />
                <button type="button" onClick={sendSignupOtp} disabled={submitting}>
                  Send OTP
                </button>
              </div>
            </label>
          )}
          {error && <div className="formError">{error}</div>}
          {notice && <div className="formNotice">{notice}</div>}
          <button className="primaryButton" type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : mode === "login" ? "Login" : "Register"}
          </button>
        </form>

        <p className="authSwitch">
          {mode === "login" ? "Don't have an account?" : "Already have an account?"}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Register" : "Login"}
          </button>
        </p>
      </section>
    </main>
  );
}

function Topbar({ currentUser }) {
  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">{currentUser.role === "admin" ? "Admin workspace" : "Student workspace"}</p>
        <h1>
          {currentUser.role === "admin"
            ? "Create, schedule, and evaluate aptitude tests."
            : "View and attempt tests assigned to your college or school."}
        </h1>
      </div>
      <div className="searchBox">
        <Search size={17} />
        <input aria-label="Search" placeholder="Search tests, questions, students" />
      </div>
    </header>
  );
}

function Dashboard({ stats, tests }) {
  return (
    <section className="viewStack">
      <div className="heroBand">
        <div>
          <div className="heroIcon">
            <Sparkles size={20} />
          </div>
          <h2>Create, conduct, and evaluate aptitude tests at scale.</h2>
          <p>Manage test schedules, eligibility, auto-grading, and result review.</p>
        </div>
        <div className="heroMetrics">
          <Metric label="Active tests" value={stats.tests} icon={ClipboardList} />
          <Metric label="Question bank" value={stats.questions} icon={BookOpenCheck} />
          <Metric label="Attempts" value={stats.attempts} icon={Users} />
          <Metric label="Avg score" value={`${stats.average}%`} icon={BarChart3} />
        </div>
      </div>

      <div className="sectionGrid">
        <section className="panel wide">
          <div className="panelHead">
            <div>
              <p className="eyebrow">Scheduled exams</p>
              <h2>Institution test sessions</h2>
            </div>
            <button className="iconButton" title="Refresh">
              <TimerReset size={18} />
            </button>
          </div>
          {tests.map((test) => (
            <TestRow key={test.id} test={test} />
          ))}
        </section>

        <section className="panel">
          <p className="eyebrow">Admin controls</p>
          <h2>What stays admin-only</h2>
          <ul className="checkList">
            <li><ShieldCheck size={17} /> Test creation and scheduling</li>
            <li><Clock3 size={17} /> Time windows and eligibility</li>
            <li><CheckCircle2 size={17} /> Results and manual review</li>
          </ul>
        </section>
      </div>
    </section>
  );
}

function Metric({ label, value, icon: Icon }) {
  return (
    <div className="metric">
      <Icon size={18} />
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function TestRow({ test }) {
  return (
    <div className="testRow">
      <div>
        <strong>{test.title}</strong>
        <span>
          {test.institution} | {test.eligibleGroups.join(", ")} | {test.durationMinutes} min | code{" "}
          {test.accessCode}
        </span>
      </div>
      <div className="testMeta">
        <span className={`status ${test.status}`}>{test.status}</span>
        <b>{test.averageScore}%</b>
      </div>
    </div>
  );
}

function StudentHome({ user, tests, attemptedTestIds, attempts, onStart }) {
  return (
    <section className="viewStack">
      <div className="heroBand studentHero">
        <div>
          <div className="heroIcon">
            <PlayCircle size={20} />
          </div>
          <h2>Tests assigned to {user.institution}</h2>
          <p>
            You are logged in as {user.group}. Only tests scheduled for your school or college and
            group will appear here.
          </p>
        </div>
      </div>

      <section className="panel">
        <p className="eyebrow">Available tests</p>
        <h2>My scheduled aptitude tests</h2>
        {!tests.length && (
          <div className="emptyState">
            No test is scheduled for your institution or group right now.
          </div>
        )}
        {tests.map((test) => {
          const alreadySubmitted = attemptedTestIds.has(test.id);
          const attempt = attempts.find(
            (item) => item.testId === test.id && item.email === user.email && !item.isRevoked
          );
          return (
            <div className="studentTestRow" key={test.id}>
              <div>
                <strong>{test.title}</strong>
                <span>
                  {test.startsAtLabel} | {test.durationMinutes} min | {test.questions.length} questions
                </span>
                {alreadySubmitted && (
                  <span className="submittedText">
                    Marks: {attempt?.score ?? 0}/{attempt?.maxScore ?? 0} ({attempt?.percent ?? 0}%)
                  </span>
                )}
              </div>
              <button
                className="primaryButton"
                onClick={() => onStart(test)}
                disabled={test.status !== "active" || alreadySubmitted}
              >
                {alreadySubmitted ? "Submitted" : test.status === "active" ? "Start Test" : "Scheduled"}
              </button>
            </div>
          );
        })}
      </section>
    </section>
  );
}

function Builder({ questions, colleges, onPublish }) {
  const [form, setForm] = useState({
    title: "Campus Placement Aptitude Mock",
    institution: colleges[0]?.name || "",
    eligibleGroup: "",
    durationMinutes: 30,
    status: "active",
    visibleToAll: false,
  });
  const [draftQuestions, setDraftQuestions] = useState([]);
  const [manualQuestion, setManualQuestion] = useState({
    prompt: "",
    type: "mcq",
    category: "Aptitude",
    difficulty: "medium",
    options: "",
    correctAnswer: "",
    points: 1,
  });
  const [jsonText, setJsonText] = useState(`[
  {
    "prompt": "If 15% of a number is 45, what is the number?",
    "type": "mcq",
    "category": "Quantitative Aptitude",
    "difficulty": "easy",
    "options": ["250", "275", "300", "350"],
    "correctAnswer": "300",
    "points": 1
  }
]`);
  const [error, setError] = useState("");

  const selectedCollege = colleges.find((college) => college.name === form.institution);
  const collegeGroups = selectedCollege?.groups || [];

  function cleanQuestion(payload) {
    return {
      prompt: String(payload.prompt || "").trim(),
      type: payload.type || "mcq",
      category: payload.category || "Aptitude",
      difficulty: payload.difficulty || "medium",
      options: Array.isArray(payload.options)
        ? payload.options
        : String(payload.options || "")
            .split(",")
            .map((option) => option.trim())
            .filter(Boolean),
      correctAnswer: payload.correctAnswer || "",
      acceptedAnswers: payload.acceptedAnswers || [],
      explanation: payload.explanation || "",
      points: Number(payload.points) || 1,
    };
  }

  function addManualQuestion() {
    const question = cleanQuestion(manualQuestion);
    if (!question.prompt) {
      setError("Question prompt is required");
      return;
    }
    setDraftQuestions([question, ...draftQuestions]);
    setManualQuestion({ ...manualQuestion, prompt: "", options: "", correctAnswer: "" });
    setError("");
  }

  function parseJsonQuestions() {
    try {
      const parsed = JSON.parse(jsonText);
      const list = Array.isArray(parsed) ? parsed : parsed.questions;
      if (!Array.isArray(list)) throw new Error("JSON must be an array or { questions: [] }");
      const next = list.map(cleanQuestion).filter((question) => question.prompt);
      setDraftQuestions([...next, ...draftQuestions]);
      setError("");
    } catch (parseError) {
      setError(parseError.message || "Invalid JSON");
    }
  }

  async function publish() {
    if (!form.title.trim()) {
      setError("Test title is required");
      return;
    }
    if (!form.visibleToAll && !form.institution.trim()) {
      setError("Select a college or choose All students");
      return;
    }

    await onPublish({
      title: form.title,
      durationMinutes: Number(form.durationMinutes) || 30,
      status: form.status,
      institution: form.visibleToAll ? "All" : form.institution,
      visibleToAll: form.visibleToAll,
      eligibleGroups: form.visibleToAll ? [] : [form.eligibleGroup].filter(Boolean),
      newQuestions: draftQuestions,
      questions: questions.slice(0, 0).map((question) => ({ question: question.id, points: question.points || 1 })),
    });
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <div>
          <p className="eyebrow">Test builder</p>
          <h2>Create aptitude test paper</h2>
        </div>
        <button className="primaryButton" onClick={publish}>
          <FilePlus2 size={18} />
          Publish
        </button>
      </div>
      {error && <div className="formError">{error}</div>}
      <div className="formGrid">
        <label>
          Test title
          <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label>
          Visible to
          <select
            value={form.visibleToAll ? "all" : "college"}
            onChange={(event) => setForm({ ...form, visibleToAll: event.target.value === "all" })}
          >
            <option value="college">Selected college</option>
            <option value="all">All students</option>
          </select>
        </label>
        {!form.visibleToAll && (
          <>
            <label>
              College or school
              <select value={form.institution} onChange={(event) => setForm({ ...form, institution: event.target.value, eligibleGroup: "" })}>
                <option value="">Select college</option>
                {colleges.map((college) => (
                  <option key={college._id} value={college.name}>{college.name}</option>
                ))}
              </select>
            </label>
            <label>
              Eligible group
              <select value={form.eligibleGroup} onChange={(event) => setForm({ ...form, eligibleGroup: event.target.value })}>
                <option value="">All groups in college</option>
                {collegeGroups.map((group) => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          Duration
          <input type="number" min="1" value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: event.target.value })} />
        </label>
        <label>
          Status
          <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
          </select>
        </label>
      </div>
      <div className="builderGrid">
        <div>
          <p className="eyebrow">Manual question</p>
          <div className="formGrid single">
            <label>
              Question
              <textarea value={manualQuestion.prompt} onChange={(event) => setManualQuestion({ ...manualQuestion, prompt: event.target.value })} />
            </label>
            <label>
              Options comma separated
              <input value={manualQuestion.options} onChange={(event) => setManualQuestion({ ...manualQuestion, options: event.target.value })} />
            </label>
            <label>
              Correct answer
              <input value={manualQuestion.correctAnswer} onChange={(event) => setManualQuestion({ ...manualQuestion, correctAnswer: event.target.value })} />
            </label>
            <label>
              Points
              <input type="number" min="1" value={manualQuestion.points} onChange={(event) => setManualQuestion({ ...manualQuestion, points: event.target.value })} />
            </label>
          </div>
          <button className="primaryButton secondaryButton" type="button" onClick={addManualQuestion}>
            <Plus size={18} />
            Add question
          </button>
        </div>
        <div>
          <p className="eyebrow">JSON parser format</p>
          <textarea className="jsonBox" value={jsonText} onChange={(event) => setJsonText(event.target.value)} />
          <button className="primaryButton secondaryButton" type="button" onClick={parseJsonQuestions}>
            <Upload size={18} />
            Parse JSON
          </button>
        </div>
      </div>
      <div className="questionPicker">
        {draftQuestions.map((question, index) => (
          <div className="questionLine" key={`${question.prompt}-${index}`}>
            <span>{question.prompt}</span>
            <b>{question.points} pts</b>
          </div>
        ))}
      </div>
    </section>
  );
}

function CollegeManager({ colleges, onAdd }) {
  const [name, setName] = useState("");
  const [groups, setGroups] = useState("");
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!name.trim()) {
      setError("College name is required");
      return;
    }
    await onAdd({ name, groups });
    setName("");
    setGroups("");
    setError("");
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <div>
          <p className="eyebrow">College list</p>
          <h2>Add colleges for contests and tests</h2>
        </div>
      </div>
      <form className="formGrid" onSubmit={submit}>
        <label>
          College name
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Groups comma separated
          <input value={groups} onChange={(event) => setGroups(event.target.value)} placeholder="BCA 2026, BTech CSE" />
        </label>
        {error && <div className="formError">{error}</div>}
        <button className="primaryButton" type="submit">
          <Plus size={18} />
          Add college
        </button>
      </form>
      <div className="bankGrid collegeGrid">
        {colleges.map((college) => (
          <article className="questionCard" key={college._id}>
            <span className="pill">{college.name}</span>
            <p>{college.groups?.length ? college.groups.join(", ") : "All groups"}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function QuestionBank({ questions, onAdd, onCreate }) {
  const [form, setForm] = useState({
    prompt: "",
    type: "mcq",
    category: "Aptitude",
    difficulty: "medium",
    options: "",
    correctAnswer: "",
    points: 1,
  });
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (!form.prompt.trim()) {
      setError("Question prompt is required");
      return;
    }
    await onCreate({
      ...form,
      options: form.options.split(",").map((option) => option.trim()).filter(Boolean),
      points: Number(form.points) || 1,
    });
    setForm({ ...form, prompt: "", options: "", correctAnswer: "" });
    setError("");
  }

  return (
    <section className="panel">
      <div className="panelHead">
        <div>
          <p className="eyebrow">Repository</p>
          <h2>Question bank</h2>
        </div>
        <button className="primaryButton" onClick={onAdd}>
          <FilePlus2 size={18} />
          Add sample
        </button>
      </div>
      <form className="formGrid bankForm" onSubmit={submit}>
        <label>
          Question
          <textarea value={form.prompt} onChange={(event) => setForm({ ...form, prompt: event.target.value })} />
        </label>
        <label>
          Options comma separated
          <input value={form.options} onChange={(event) => setForm({ ...form, options: event.target.value })} />
        </label>
        <label>
          Correct answer
          <input value={form.correctAnswer} onChange={(event) => setForm({ ...form, correctAnswer: event.target.value })} />
        </label>
        <label>
          Points
          <input type="number" min="1" value={form.points} onChange={(event) => setForm({ ...form, points: event.target.value })} />
        </label>
        {error && <div className="formError">{error}</div>}
        <button className="primaryButton" type="submit">
          <Plus size={18} />
          Save question
        </button>
      </form>
      <div className="bankGrid">
        {questions.map((question) => (
          <article className="questionCard" key={question.id}>
            <div>
              <span className="pill">{question.category}</span>
              <span className="pill soft">{question.difficulty}</span>
            </div>
            <h3>{question.prompt}</h3>
            <p>{question.type} | {question.points} points</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function StudentExam({
  test,
  selectedAnswers,
  setSelectedAnswers,
  onSubmit,
  lastScore,
  canAttempt,
  proctoring,
  setProctoring,
}) {
  const [deadline, setDeadline] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [examStarted, setExamStarted] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  async function enterFullscreen() {
    const root = document.documentElement;
    if (root.requestFullscreen) {
      await root.requestFullscreen();
    }
    setDeadline(Date.now() + test.durationMinutes * 60 * 1000);
    setRemainingSeconds(test.durationMinutes * 60);
    setExamStarted(true);
  }

  function registerViolation(type) {
    if (lastScore || autoSubmitted) return;

    setProctoring((current) => {
      const next = {
        ...current,
        [type]: current[type] + 1,
      };
      const total = next.tabSwitches + next.fullscreenExited;

      if (total >= 3) {
        setAutoSubmitted(true);
        window.setTimeout(() => onSubmit("violation_limit"), 0);
      }

      return next;
    });
  }

  useEffect(() => {
    if (!examStarted || lastScore) return undefined;

    function handleVisibility() {
      if (document.hidden) registerViolation("tabSwitches");
    }

    function handleFullscreen() {
      if (!document.fullscreenElement) registerViolation("fullscreenExited");
    }

    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("fullscreenchange", handleFullscreen);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("fullscreenchange", handleFullscreen);
    };
  }, [examStarted, lastScore, autoSubmitted]);

  useEffect(() => {
    if (!deadline || lastScore || autoSubmitted) return undefined;

    const interval = window.setInterval(() => {
      const nextRemaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(nextRemaining);

      if (nextRemaining <= 0) {
        setAutoSubmitted(true);
        onSubmit("time_up");
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [deadline, lastScore, autoSubmitted]);

  if (!test || !canAttempt) {
    return (
      <section className="panel">
        <p className="eyebrow">No access</p>
        <h2>No assigned exam selected</h2>
        <p className="mutedText">
          A test will open only when it is scheduled for your school or college and your group.
        </p>
      </section>
    );
  }

  if (!examStarted && !lastScore) {
    return (
      <section className="panel examStart">
        <p className="eyebrow">Ready check</p>
        <h2>{test.title}</h2>
        <p className="mutedText">
          This exam runs in fullscreen mode. Leaving fullscreen or switching tabs is recorded as a
          violation. On 3 violations, the test auto-submits.
        </p>
        <button className="primaryButton" onClick={enterFullscreen}>
          Enter Fullscreen and Start
        </button>
      </section>
    );
  }

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  const totalViolations = proctoring.tabSwitches + proctoring.fullscreenExited;
  const remainingViolations = Math.max(0, 3 - totalViolations);
  const currentQuestion = test.questions[currentQuestionIndex];
  const violationStatus = totalViolations >= 2 ? "danger" : totalViolations === 1 ? "warning" : "clear";

  if (!currentQuestion) {
    return (
      <section className="panel">
        <p className="eyebrow">No questions</p>
        <h2>This test has no questions yet</h2>
      </section>
    );
  }

  return (
    <section className="examLayout">
      <div className="examHeader">
        <div>
          <p className="eyebrow">Student mode</p>
          <h2>{test.title}</h2>
          <div className="examStats">
            <span>{test.questions.length} questions</span>
            <span>{minutes}:{seconds} remaining</span>
            <span className={`violationPill ${violationStatus}`}>
              Proctoring: {totalViolations}/3 violations
            </span>
          </div>
        </div>
        <button className="primaryButton" onClick={() => onSubmit("manual")} disabled={Boolean(lastScore)}>
          Submit Test
        </button>
      </div>

      {totalViolations > 0 && (
        <div className={`violationBanner ${totalViolations >= 2 ? "danger" : ""}`}>
          <strong>Violation warning: {totalViolations}/3</strong>
          <span>
            Tab switches: {proctoring.tabSwitches} | Fullscreen exits: {proctoring.fullscreenExited} |{" "}
            {remainingViolations > 0
              ? `${remainingViolations} more violation${remainingViolations === 1 ? "" : "s"} will auto-submit the test.`
              : "Test is being auto-submitted."}
          </span>
        </div>
      )}

      <div className="questionNav">
        {test.questions.map((question, index) => (
          <button
            key={question.id}
            className={`${currentQuestionIndex === index ? "active" : ""} ${
              selectedAnswers[question.id] ? "answered" : ""
            }`}
            onClick={() => setCurrentQuestionIndex(index)}
          >
            {index + 1}
          </button>
        ))}
      </div>

      <article className="examQuestion" key={currentQuestion.id}>
        <span className="qIndex">Question {currentQuestionIndex + 1}</span>
        <h3>{currentQuestion.prompt}</h3>
        {currentQuestion.options ? (
          <div className="optionGrid">
            {currentQuestion.options.map((option) => (
              <button
                className={selectedAnswers[currentQuestion.id] === option ? "selected" : ""}
                key={option}
                onClick={() => setSelectedAnswers({ ...selectedAnswers, [currentQuestion.id]: option })}
              >
                {option}
              </button>
            ))}
          </div>
        ) : (
          <textarea
            placeholder="Type your answer"
            value={selectedAnswers[currentQuestion.id] || ""}
            onChange={(event) =>
              setSelectedAnswers({ ...selectedAnswers, [currentQuestion.id]: event.target.value })
            }
          />
        )}
      </article>

      <div className="examPager">
        <button
          className="tableButton"
          disabled={currentQuestionIndex === 0}
          onClick={() => setCurrentQuestionIndex((index) => Math.max(0, index - 1))}
        >
          Previous
        </button>
        <button
          className="tableButton"
          disabled={currentQuestionIndex === test.questions.length - 1}
          onClick={() =>
            setCurrentQuestionIndex((index) => Math.min(test.questions.length - 1, index + 1))
          }
        >
          Next
        </button>
      </div>
    </section>
  );
}

function Results({ attempts, tests, onAllowRetake }) {
  const [selectedTestId, setSelectedTestId] = useState(tests[0]?.id || "");
  const [answerAttempt, setAnswerAttempt] = useState(null);
  const selectedTest = tests.find((test) => test.id === selectedTestId);
  const filteredAttempts = attempts.filter((attempt) => attempt.testId === selectedTestId);

  useEffect(() => {
    if (!selectedTestId && tests.length) {
      setSelectedTestId(tests[0].id);
    }
  }, [selectedTestId, tests]);

  return (
    <section className="viewStack">
      <div className="panel">
        <div className="panelHead">
          <div>
            <p className="eyebrow">Evaluation</p>
            <h2>Contest wise results</h2>
          </div>
          <select
            className="contestSelect"
            value={selectedTestId}
            onChange={(event) => {
              setSelectedTestId(event.target.value);
              setAnswerAttempt(null);
            }}
          >
            <option value="">Select contest</option>
            {tests.map((test) => (
              <option key={test.id} value={test.id}>{test.title}</option>
            ))}
          </select>
        </div>
        {!selectedTest && <div className="emptyState">Select a contest to see results.</div>}
        {selectedTest && !filteredAttempts.length && (
          <div className="emptyState">No submissions for this contest yet.</div>
        )}
        {selectedTest && filteredAttempts.length > 0 && (
          <div className="resultTableWrap">
            <table className="resultTable">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>College</th>
                  <th>Group</th>
                  <th>Marks</th>
                  <th>Violation</th>
                  <th>Answers</th>
                  <th>Retake</th>
                </tr>
              </thead>
              <tbody>
                {filteredAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>{attempt.name}</td>
                    <td>{attempt.email}</td>
                    <td>{attempt.institution}</td>
                    <td>{attempt.group || "-"}</td>
                    <td>
                      <strong>{attempt.score}/{attempt.maxScore} ({attempt.percent}%)</strong>
                      {attempt.isRevoked && <span className="revokedText">Retake allowed</span>}
                    </td>
                    <td>
                      <span className={`violationMini ${attempt.violationCount >= 2 ? "danger" : attempt.violationCount ? "warning" : "clear"}`}>
                        {attempt.violationCount}/3
                      </span>
                      <small>
                        Tab {attempt.proctoring.tabSwitches || 0}, Fullscreen{" "}
                        {attempt.proctoring.fullscreenExited || 0}
                      </small>
                    </td>
                    <td>
                      <button className="tableButton" onClick={() => setAnswerAttempt(attempt)}>
                        View
                      </button>
                    </td>
                    <td>
                      <button
                        className="tableButton"
                        onClick={() => onAllowRetake(attempt.id)}
                        disabled={attempt.isRevoked}
                      >
                        {attempt.isRevoked ? "Allowed" : "Allow retake"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {answerAttempt && (
        <div className="panel">
          <div className="panelHead">
            <div>
              <p className="eyebrow">Answer sheet</p>
              <h2>{answerAttempt.name}</h2>
            </div>
            <button className="tableButton" onClick={() => setAnswerAttempt(null)}>Close</button>
          </div>
          <div className="answerList">
            {answerAttempt.answers.map((answer, index) => (
              <div className="answerRow" key={`${answer.question}-${index}`}>
                <strong>Q{index + 1}. {answer.question}</strong>
                <span>Answer: {String(answer.response || "-")}</span>
                <span>Correct: {String(answer.correctAnswer || "-")}</span>
                <b>{answer.awardedPoints}/{answer.points} marks</b>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel">
        <p className="eyebrow">Analytics</p>
        <h2>Performance snapshot</h2>
        {tests.map((test) => (
          <div className="progressRow" key={test.id}>
            <span>{test.title}</span>
            <div><i style={{ width: `${test.averageScore}%` }} /></div>
            <b>{test.averageScore}%</b>
          </div>
        ))}
      </div>
    </section>
  );
}

export default App;
