# Danny's OS

A personal portfolio website presented as a simulated desktop operating system called Danny's OS, where visitors open Applications from desktop icons.

## Language

**Desktop**:
The full-screen simulated workspace containing the Taskbar, desktop icons, and open Application windows.
_Avoid_: Home page, homepage

**Taskbar**:
The persistent bar showing Danny's OS branding, open Applications, and the date and time.
_Avoid_: Topbar, header

**Start menu**:
The menu opened from the DANNY'S OS logo in the **Taskbar** that lists every available **Application** and opens or focuses it on click.
_Avoid_: App drawer, launcher

**Taskbar entry**:
A **Taskbar** item for an opened **Application** that focuses or restores it when clicked; the focused **Application**'s entry is highlighted.
_Avoid_: Tab, dock icon

**Focused Application**:
The topmost **Application** window currently receiving input; its **Taskbar entry** is highlighted.
_Avoid_: Active window, current app

**Application**:
A windowed program opened from a desktop Executable (for example Note, Contact, Introduction).
_Avoid_: App, widget

**Executable**:
The desktop icon that launches an Application on double-click.
_Avoid_: Shortcut, desktop icon

**Popup**:
A transient window opened by clicking content inside an Application (such as an image in a Note) rather than from an Executable.
_Avoid_: Image window, modal

**Note**:
A user-authored text entry in the Note Application, identified by a title and carrying a date/time and content.
_Avoid_: Page, document

**Note Image**:
A picture uploaded into a **Note**. It belongs to that Note and is removed when the Note is deleted.
_Avoid_: Attachment, upload

**Read mode**:
The default view of a **Note**, showing its content rendered for reading.
_Avoid_: Preview mode, view mode

**Edit mode**:
The view of a **Note** in which its title and content can be changed; changes save automatically.
_Avoid_: Write mode, composer

**Project Timeline**:
The Application showing the project **Roadmap** alongside its GitHub commit history, ten commits per page.
_Avoid_: Git log app, changelog

**Roadmap**:
The `💡 Ideal` and `✅ Todo List` sections of the project README, shown as a read-only checklist inside the **Project Timeline**.
_Avoid_: Backlog, plan

**Timeline Snapshot**:
The bundled fallback data for the **Project Timeline** — README roadmap plus the ten newest commits — used when live GitHub data is unavailable.
_Avoid_: Cache, offline dump

**Commit Entry**:
One row in the **Project Timeline** commit list: date/time, commit message, and a short SHA link.
_Avoid_: Log line, revision

**Project List**:
The Application showing Danny's GitHub work on a Projects tab and aggregated language Skills on a Skills tab.
_Avoid_: Portfolio grid, repo app

**Project Snapshot**:
The bundled fallback data for the **Project List** — project metadata and language breakdowns — used when live GitHub data is unavailable or omits private repositories.
_Avoid_: Cache, offline dump

**Skill**:
A language from the GitHub language breakdowns, aggregated across projects in the **Project List** Skills tab with project count and share.
_Avoid_: Tag, keyword
