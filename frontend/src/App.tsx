import { Button, Center, Container, Stack, useMantineColorScheme } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { CreateAssignmentModal } from "./components/assignments/CreateAssignmentModal";
import { assignmentStrings } from "./components/assignments/strings";
import { ErrorState, LoadingState } from "./components/ui/RequestState";
import { ALL_STUDENTS_ID } from "./constants/app";
import { ExamPrepPage } from "./features/exam-prep/ExamPrepPage";
import { useAssignments } from "./hooks/useAssignments";
import { useExams } from "./hooks/useExams";
import { useSchoolStructure } from "./hooks/useSchoolStructure";
import { useSession } from "./hooks/useSession";
import { AppLayout } from "./layouts/AppLayout";
import { AdminDashboardPage } from "./pages/admin/AdminDashboardPage";
import { AuthPage } from "./pages/auth/AuthPage";
import { authStrings } from "./pages/auth/strings";
import { AssignmentsPage } from "./pages/parent/AssignmentsPage";
import { CalendarPage } from "./pages/parent/CalendarPage";
import { ExamsPage } from "./pages/parent/ExamsPage";
import { LearningRemindersPage } from "./pages/parent/LearningRemindersPage";
import { MessagesPage } from "./pages/parent/MessagesPage";
import { ParentDashboardPage } from "./pages/parent/ParentDashboardPage";
import { StudentDashboardPage } from "./pages/student/StudentDashboardPage";
import { TeacherDashboardPage } from "./pages/teacher/TeacherDashboardPage";
import type { AuthUser } from "./services/authService";
import { appStrings, navigationStrings as nav } from "./shared/strings/app";
import { commonStrings } from "./shared/strings/common";
import { schoolStructureStrings } from "./shared/strings/schoolStructure";
import type { AppPage, AssignmentStatus, Role } from "./types/domain";

export default function App() {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // The local demo works offline. Never queue a personal write for a later login.
          queries: { networkMode: "always", staleTime: 30_000, retry: false, refetchOnWindowFocus: false },
          mutations: { networkMode: "always", retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <SessionGate />
    </QueryClientProvider>
  );
}

function SessionGate() {
  const { session, setUser, logout } = useSession();
  const [demo, setDemo] = useState(false);
  if (demo) {
    return (
      <Container size="lg" py="lg" dir="rtl">
        <Button mb="lg" variant="subtle" onClick={() => setDemo(false)}>
          {authStrings.backToLogin}
        </Button>
        <ExamPrepPage userId="demo" initialDemo />
      </Container>
    );
  }
  if (session.isPending)
    return (
      <Center h="100vh">
        <LoadingState message={authStrings.loading} />
      </Center>
    );
  if (session.isError) {
    return (
      <Center h="100vh">
        <Stack>
          <ErrorState message={authStrings.sessionError} onRetry={() => void session.refetch()} />
          <Button variant="light" onClick={() => setDemo(true)}>
            {authStrings.tryDemo}
          </Button>
        </Stack>
      </Center>
    );
  }
  if (!session.data) return <AuthPage onAuthenticated={setUser} onTryDemo={() => setDemo(true)} />;
  return (
    <AuthenticatedApp
      key={session.data.id}
      user={session.data}
      onLogout={() => {
        if (!logout.isPending)
          logout.mutate(undefined, {
            onError: () => notifications.show({ message: authStrings.logoutError, color: "red" }),
          });
      }}
    />
  );
}

function AuthenticatedApp({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const role = user.role.toLowerCase() as Role;
  const [page, setPage] = useState<AppPage>(nav.overview);
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const [filter, setFilter] = useState<typeof commonStrings.all | AssignmentStatus>(commonStrings.all);
  const [showCreate, setShowCreate] = useState(false);
  const exams = useExams(user);
  const assignments = useAssignments(user, ALL_STUDENTS_ID, filter);
  const classes = useSchoolStructure(user);

  const markComplete = async (id: string) => {
    if (await assignments.complete(id)) {
      notifications.show({ message: assignmentStrings.completedNotification, color: "teal" });
    }
  };

  function renderPage() {
    if (page === nav.messages && (role === "teacher" || role === "parent")) return <MessagesPage user={user} />;
    if (role === "admin") return <AdminDashboardPage />;
    if (role === "teacher")
      return (
        <>
          {classes.isError && (
            <ErrorState message={schoolStructureStrings.loadError} onRetry={() => void classes.refetch()} />
          )}
          {classes.isLoading && <LoadingState message={schoolStructureStrings.loading} />}
          <TeacherDashboardPage
            classes={classes.isError ? [] : (classes.data ?? [])}
            onCreate={() => setShowCreate(true)}
          />
        </>
      );
    if (page === nav.assignments)
      return (
        <AssignmentsPage
          assignments={assignments.visibleItems}
          filter={filter}
          onFilterChange={setFilter}
          onComplete={markComplete}
          loading={assignments.loading}
          error={assignments.error}
          onRetry={assignments.reload}
        />
      );
    if (page === nav.exams) return <ExamsPage {...exams} />;
    if (page === nav.calendar) return <CalendarPage />;
    if (role === "parent") return page === appStrings.settings ? <LearningRemindersPage /> : <ParentDashboardPage />;
    if (page === nav.examPrep) return <ExamPrepPage userId={user.id} />;
    return (
      <StudentDashboardPage
        assignments={assignments.visibleItems}
        assignmentsLoading={assignments.loading}
        assignmentsError={assignments.error}
        onRetryAssignments={assignments.reload}
        exams={exams.exams}
        examsLoading={exams.loading}
        examsError={exams.error}
        onRetryExams={exams.onRetry}
        onComplete={markComplete}
        onPrepare={() => setPage(nav.examPrep)}
      />
    );
  }

  return (
    <AppLayout
      role={role}
      user={user}
      page={page}
      darkMode={colorScheme === "dark"}
      onLogout={onLogout}
      onPageChange={setPage}
      onThemeToggle={() => toggleColorScheme()}
    >
      {renderPage()}
      {showCreate && (
        <CreateAssignmentModal
          onClose={() => setShowCreate(false)}
          onPublish={() => {
            setShowCreate(false);
            notifications.show({ message: assignmentStrings.publishedNotification, color: "indigo" });
          }}
        />
      )}
    </AppLayout>
  );
}
