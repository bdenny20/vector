import type { ReactNode } from "react";

type AppShellProps = {
    children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
    return (
        <div className="app-shell">
            <header className="top-nav">
                <div className="brand">
                    <div className="brand-mark">V</div>
                    <div className="brand-name">Vector</div>
                </div>

                <nav className="top-nav-links" aria-label="Main navigation">
                    <button className="top-nav-link active">Calendar</button>
                    <button className="top-nav-link">Maintenance</button>
                    <button className="top-nav-link">Trips</button>
                    <button className="top-nav-link">Analytics</button>
                    <button className="top-nav-link">Compliance</button>
                    <button className="top-nav-link">Settings</button>
                </nav>

                <div className="top-nav-actions">
                    <button className="alert-button">Alerts <span>14</span></button>
                    <button className="org-button">Vector Aviation ▾</button>
                    <button className="avatar-button">AK</button>
                </div>
            </header>

            <main className="app-main">{children}</main>
        </div>
    );
}