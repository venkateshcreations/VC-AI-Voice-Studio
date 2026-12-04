# Contributing to VC - AI Voice Studio

Thank you for your interest in contributing to **VC - AI Voice Studio**!

## Guidelines
1. **100% Local & Private**: Never introduce cloud API calls, analytics, telemetry, or external tracking.
2. **Honest AI Capabilities**: Do not fabricate voice options or claim capabilities (such as arbitrary voice cloning) that the underlying local model does not support.
3. **Lightweight & Modular**: Keep dependencies minimal and code modular across `backend/app/` and `frontend/src/`.
4. **Testing**: Run `python -m pytest` in `backend/` and `npm --prefix frontend run build` before opening a pull request.

## Development Workflow
1. Fork the repository and create a feature branch.
2. Make your changes with clear, concise commits.
3. Verify all backend tests and frontend TypeScript builds pass.
4. Open a pull request describing your changes and how they were tested.
