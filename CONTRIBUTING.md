# Contributing to TrekSync

Thank you for contributing to TrekSync.

This document explains the contribution workflow and collaboration rules followed by the TrekSync development team.

All team members must follow these guidelines to maintain a consistent and organized development process.

## 1. Project Team

| Name                   | Role                     | GitHub Username |
| ---------------------- | ------------------------ | --------------- |
| Vishnu V.              | Project Lead & Developer | Vishnu-292007   |
| Vasanthanarayanan M.S. | Developer                | Vasanth2126     |
| Manasa P.              | Developer                | manasaperumal   |
| Yashvanth P.M.         | Developer                | Yashzz-006      |

**Project Mentor:** Satheesh

## 2. Before Contributing

Before starting development, team members should:

1. Accept the GitHub repository invitation.
2. Ensure Git is installed.
3. Configure Git username and email.
4. Clone the TrekSync repository.
5. Open the project in VS Code.
6. Understand the project requirements.
7. Review the development guidelines.
8. Synchronize with the latest `develop` branch.

Repository:

[https://github.com/Vishnu-292007/TrekSync](https://github.com/Vishnu-292007/TrekSync)

## 3. Branching Strategy

TrekSync uses a branch-based workflow.

### Main Branches

| Branch    | Purpose                       |
| --------- | ----------------------------- |
| `main`    | Stable and release-ready code |
| `develop` | Integration branch            |

### Working Branches

Create a separate branch for each feature, bug fix or documentation change.

Examples:

```text
feature/user-registration
feature/group-creation
feature/trip-management
feature/expense-management
feature/location-sharing
bugfix/login-validation
docs/database-documentation
```

Do not directly implement features on `main` or `develop`.

## 4. Getting Started with a Task

Before starting a task:

1. Check the assigned task and its requirements.
2. Confirm the expected functionality.
3. Identify affected services or frontend modules.
4. Check for dependencies on other developers' work.
5. Inform the team if clarification is needed.

The Project Lead coordinates task assignments and tracks progress.

## 5. Creating a Working Branch

Always start from the latest `develop` branch.

```bash
git switch develop
git pull origin develop
git switch -c feature/your-feature-name
```

Replace the branch name with the task you are working on.

Example:

```bash
git switch -c feature/user-registration
```

## 6. Development Process

While implementing a task:

- Follow the development guidelines.
- Keep changes focused on the assigned task.
- Avoid modifying unrelated files.
- Test changes locally.
- Update relevant documentation.
- Communicate blockers early.

Before committing, review the files you changed.

```bash
git status
git diff
```

## 7. Commit Guidelines

Use meaningful commit messages.

Format:

```text
type: short description
```

Examples:

```text
feat: implement user registration
feat: add group creation
fix: resolve login validation issue
docs: update database documentation
refactor: improve group service structure
test: add authentication tests
```

Stage and commit your changes:

```bash
git add .
git commit -m "feat: add user registration"
```

Avoid unclear commit messages such as:

```text
update
changes
final
new code
```

## 8. Pushing Changes

Push your working branch to GitHub.

```bash
git push -u origin feature/your-feature-name
```

For subsequent pushes to the same branch:

```bash
git push
```

Do not push unfinished work directly to `main` or `develop`.

## 9. Creating a Pull Request

After pushing your branch:

1. Open the TrekSync GitHub repository.
2. Navigate to the Pull Requests section.
3. Select New Pull Request.
4. Choose `develop` as the base branch.
5. Choose your working branch as the compare branch.
6. Add a meaningful title.
7. Describe the changes.
8. Mention the testing performed.
9. Assign another developer as reviewer.
10. Create the Pull Request.

All feature and documentation Pull Requests should target `develop`.

## 10. Pull Request Review Rules

Every Pull Request must be reviewed by at least one other developer.

Reviewers should verify:

- Requirement alignment.
- Code correctness.
- Security.
- Error handling.
- Code readability.
- Testing.
- Documentation updates.

The Pull Request author cannot approve their own changes.

If review comments are provided:

1. Understand the feedback.
2. Make the required changes.
3. Commit and push the updates.
4. Request another review if necessary.

A Pull Request can be merged after the required approval and checks are complete.

## 11. Keeping Branches Updated

If `develop` receives new changes while you are working, synchronize your branch before completing the Pull Request.

For example:

```bash
git fetch origin
git merge origin/develop
```

Resolve any merge conflicts carefully and test the application again.

## 12. Merge Strategy

The approved Pull Request is merged into `develop`.

The `main` branch is updated only when the project reaches an approved stable release or submission milestone.

Do not merge unfinished or unreviewed work.

## 13. Handling Merge Conflicts

If Git reports a merge conflict:

1. Identify the conflicting files.
2. Open them in VS Code.
3. Review both changes.
4. Resolve conflicts without removing valid work.
5. Run relevant tests.
6. Complete the merge.
7. Push the updated branch.

If a conflict involves another developer's work, coordinate with that developer before resolving it.

## 14. Communication and Collaboration

All developers should:

- Communicate task progress regularly.
- Inform the team about blockers.
- Discuss changes affecting shared interfaces.
- Avoid duplicate implementation.
- Coordinate changes to common files.
- Attend scheduled team and mentor meetings.

Important architectural and technical decisions should be documented.

## 15. Contribution Checklist

Before creating a Pull Request, verify:

- [ ] Correct working branch is being used.
- [ ] Changes are limited to the assigned task.
- [ ] Code follows development guidelines.
- [ ] Relevant tests have been performed.
- [ ] No secrets or credentials are included.
- [ ] Documentation is updated where required.
- [ ] Commit messages are meaningful.
- [ ] Changes are pushed to GitHub.
- [ ] Pull Request targets `develop`.
- [ ] Another developer is assigned as reviewer.

## 16. Important Rules

1. Never push directly to `main`.
2. Do not directly push feature work to `develop`.
3. Use separate working branches.
4. Every Pull Request requires another developer's approval.
5. Never commit passwords, tokens or private credentials.
6. Do not overwrite another developer's work without coordination.
7. Test changes before requesting review.
8. Keep documentation synchronized with implementation.

## 17. Conclusion

Following this contribution workflow ensures that all TrekSync developers can work independently while maintaining a stable and organized codebase.

Every contribution should be understandable, tested, reviewed and integrated through GitHub Pull Requests.
