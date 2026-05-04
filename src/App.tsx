import { AppShell } from "./app/AppShell";
import { CalendarModule } from "./features/calendar/CalendarModule";

export default function App() {
  return (
      <AppShell>
        <CalendarModule />
      </AppShell>
  );
}