"""JSON API endpoints (used by the thin JS client and future clients)."""
from __future__ import annotations

from flask import Blueprint, current_app, jsonify, request, session

from ..extensions import db

api_bp = Blueprint("api", __name__, url_prefix="/api")


@api_bp.get("/healthz")
def api_health():
    try:
        db.session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:  # pragma: no cover - defensive
        db_ok = False
    return jsonify(
        {
            "status": "ok" if db_ok else "degraded",
            "db": "sqlite" if db_ok else "unavailable",
            "supabase": "disabled"
            if not current_app.config.get("SUPABASE_ENABLED")
            else "enabled",
        }
    )


from sqlalchemy import text  # noqa: E402


@api_bp.get("/profile")
def api_profile():
    profile_id = session.get("profile_id")
    if not profile_id:
        return jsonify({"error": "no profile"}), 401
    repos = current_app.extensions.get("pongue_repos")
    if repos is None:
        from ..repositories import build_repos

        repos = build_repos(current_app.config.get("SUPABASE_ENABLED", False))
        current_app.extensions["pongue_repos"] = repos
    profile = repos.profile.get_profile(profile_id)
    if profile is None:
        return jsonify({"error": "profile not found"}), 404
    return jsonify(
        {
            "id": profile.id,
            "settings": profile.settings or {},
            "meta": profile.meta or {},
        }
    )
