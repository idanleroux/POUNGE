"""Server-rendered HTML screens (Jinja2 + plain POST forms).

Every non-match screen lives here. The match page boots the thin JS client and
hands off to SocketIO for real-time state.
"""
from __future__ import annotations

import uuid
from sqlalchemy import text

from flask import (
    Blueprint,
    current_app,
    render_template,
    request,
    redirect,
    url_for,
    session,
    jsonify,
)

from ..extensions import db, socketio
from ..services import ProfileService, RunService, MatchService, MetaService

pages_bp = Blueprint("pages", __name__, template_folder="../templates")


def _services() -> tuple[ProfileService, RunService, MatchService, MetaService]:
    repos = current_app.extensions.get("pongue_repos")
    if repos is None:
        # Fallback: build default SQL repos lazily.
        from ..repositories import build_repos

        repos = build_repos(current_app.config.get("SUPABASE_ENABLED", False))
        current_app.extensions["pongue_repos"] = repos
    return (
        ProfileService(repos),
        RunService(repos),
        MatchService(repos),
        MetaService(repos),
    )


def _ensure_session_profile() -> str:
    profile_id = session.get("profile_id")
    if not profile_id:
        profile_id = uuid.uuid4().hex
        session["profile_id"] = profile_id
        session.permanent = True
    return profile_id


# ----- Title / landing -----

@pages_bp.get("/")
def title():
    profile_svc, _, _, _ = _services()
    profile = profile_svc.ensure_profile(_ensure_session_profile())
    return render_template("title.html", profile=profile)


@pages_bp.get("/healthz")
@pages_bp.get("/admin/health")
def health():
    # Duplicated here so the blueprint works standalone; the app factory also
    # registers this route. Keep both in sync.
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


@pages_bp.get("/new-run")
def new_run():
    return render_template("new_run.html")


@pages_bp.post("/new-run")
def create_run():
    profile_svc, run_svc, _, _ = _services()
    profile_svc.ensure_profile(_ensure_session_profile())
    seed = request.form.get("seed") or uuid.uuid4().hex[:12]
    loadout = request.form.get("loadout") or "classic"
    ascension = int(request.form.get("ascension") or 0)
    run = run_svc.create_run(
        profile_id=session.get("profile_id"), seed=seed, loadout=loadout, ascension=ascension
    )
    session["run_id"] = run.id
    return redirect(url_for("pages.map", run_id=run.id))


@pages_bp.get("/run/<run_id>/map")
def map(run_id):
    profile_svc, run_svc, _, _ = _services()
    run = run_svc.get_run(run_id)
    if run is None:
        return redirect(url_for("pages.title"))
    return render_template("map.html", run=run)


# ----- Placeholder screens (filled in later milestones) -----

@pages_bp.get("/run/<run_id>/match")
def match(run_id):
    return render_template("match.html", run_id=run_id)


@pages_bp.get("/run/<run_id>/shop")
def shop(run_id):
    return render_template("shop.html", run_id=run_id)


@pages_bp.get("/run/<run_id>/reward")
def reward(run_id):
    return render_template("reward.html", run_id=run_id)


@pages_bp.get("/run/<run_id>/rest")
def rest(run_id):
    return render_template("rest.html", run_id=run_id)


@pages_bp.get("/run/<run_id>/event")
def event(run_id):
    return render_template("event.html", run_id=run_id)


@pages_bp.get("/vault")
def vault():
    return render_template("vault.html")


@pages_bp.get("/codex")
def codex():
    return render_template("codex.html")


@pages_bp.get("/stats")
def stats():
    return render_template("stats.html")


@pages_bp.get("/settings")
def settings():
    return render_template("settings.html")


@pages_bp.get("/help")
def help_page():
    return render_template("help.html")
