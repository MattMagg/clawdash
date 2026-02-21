---
description: Conduct a comprehensive post-MVP analysis to identify bugs, missing core features, and refactor opportunities without implementing fixes.
---

# Post-MVP Comprehensive Audit Workflow

**Purpose**: Execute the initial testing, optimization, and debugging lifecycle for a newly created application (e.g., a dashboard). The goal is to conduct an exhaustive analysis to identify ALL glaring issues, missing core interactions, and areas needing refactoring before moving to the feature addition lifecycle.

## Core Directives & Constraints
- **IDENTIFY ONLY**: You MUST NOT implement any fixes. You MUST NOT plan for any fixes yet. Your sole job is to identify and document anything that needs to be fixed or improved.
- **PARALLELIZATION**: You MUST utilize parallel agent teams (subagents) to divide and conquer the analysis for maximum speed and coverage.
- **FRONTEND & BACKEND**: The audit must cover both the codebase (backend logic, components) and the live frontend output.

## Execution Steps

### Step 1: Initialization & Strategy
1. Review the initial project specifications to understand the intended core interactions (e.g., managing and starting sessions).
2. Determine the optimal folder structure for storing the extensive audit documentation (e.g., `docs/audit/`). Create these directories.
3. Divide the repository into logical sections for parallel analysis (e.g., API/Routers, UI Components, State Management).

### Step 2: Parallel Codebase Analysis
Launch multiple subagents in parallel to audit the divided codebase sections.
Instruct each subagent to look for:
- Glaringly obvious issues or incomplete implementations.
- Missing core functionality (e.g., UI elements that don't trigger backend actions, missing "new session" buttons).
- Errors when attempting key actions (e.g., "error when clicking on a session to view").
- Code smells, bad practices, and areas needing refactoring.
- Hardcoded values or disconnected logic.

### Step 3: Frontend UX/UI Inspection
Launch a dedicated subagent (or use your available generic browser/system tools) to inspect the live frontend of the application.
- The subagent should navigate the application as a user would.
- Attempt core interactions.
- Document any visual errors, missing buttons, broken layouts, or console errors.
*(Note: Do not rely on specific proprietary extensions or tools. Use standard, model-agnostic capabilities available to you.)*

### Step 4: Consolidation & Documentation
1. Gather the findings from all parallel subagents.
2. Synthesize the raw findings into structured, easily digestible documentation.
   - Categorize by severity (Critical, High, Medium, Low).
   - Categorize by domain (Frontend/UI, Backend/API, Missing Features).
3. Ensure every identified issue clearly states *what* is broken or incomplete, without providing the solution.
4. Present the final structured audit report to the user, confirming that the initial testing and documentation phase is complete.
