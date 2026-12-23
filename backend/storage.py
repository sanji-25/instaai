import asyncio
import hashlib
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

logger = logging.getLogger(__name__)


def _hash_key(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _serialize(doc: dict[str, Any]) -> dict[str, Any]:
    out = {}
    for k, v in doc.items():
        if isinstance(v, datetime):
            out[k] = v.isoformat()
        elif isinstance(v, dict):
            out[k] = _serialize(v)
        elif isinstance(v, list):
            out[k] = [_serialize(i) if isinstance(i, dict) else (i.isoformat() if isinstance(i, datetime) else i) for i in v]
        else:
            out[k] = v
    return out


def _matches_analysis_filters(
    doc: dict[str, Any],
    cutoff_iso: Optional[str],
    category: Optional[str],
) -> bool:
    if cutoff_iso and doc.get("timestamp", "") < cutoff_iso:
        return False
    if category and category != "all" and doc.get("category") != category:
        return False
    return True


class BaseStore:
    name = "base"

    async def init(self) -> None:
        pass

    async def close(self) -> None:
        pass

    async def get_user_by_email(self, email: str) -> Optional[dict]:
        raise NotImplementedError

    async def get_user_by_id(self, user_id: str) -> Optional[dict]:
        raise NotImplementedError

    async def create_user(self, user_doc: dict) -> Optional[dict]:
        raise NotImplementedError

    async def update_user_password(self, email: str, password_hash: str) -> None:
        raise NotImplementedError

    async def get_login_attempt(self, identifier: str) -> Optional[dict]:
        raise NotImplementedError

    async def set_login_attempt(self, identifier: str, count: int, locked_until: Optional[str] = None) -> None:
        raise NotImplementedError

    async def clear_login_attempt(self, identifier: str) -> None:
        raise NotImplementedError

    async def save_analysis(self, doc: dict) -> None:
        raise NotImplementedError

    async def get_analysis(self, analysis_id: str) -> Optional[dict]:
        raise NotImplementedError

    async def list_analyses(
        self,
        cutoff_iso: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 1000,
    ) -> list[dict]:
        raise NotImplementedError

    async def save_comparison(self, doc: dict) -> None:
        raise NotImplementedError

    async def save_scheduled_job(self, job_doc: dict) -> None:
        raise NotImplementedError

    async def get_scheduled_job(self, job_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        raise NotImplementedError

    async def list_scheduled_jobs(self, user_id: Optional[str] = None, active_only: bool = False) -> list[dict]:
        raise NotImplementedError

    async def update_scheduled_job(self, job_id: str, updates: dict) -> None:
        raise NotImplementedError

    async def delete_scheduled_job(self, job_id: str, user_id: str) -> bool:
        raise NotImplementedError

    async def get_ig_cache(self, username: str, cutoff_iso: str) -> Optional[dict]:
        raise NotImplementedError

    async def set_ig_cache(self, username: str, data: dict, fetched_at: str) -> None:
        raise NotImplementedError


class MongoStore(BaseStore):
    name = "mongodb"

    def __init__(self, mongo_url: str, db_name: str):
        from motor.motor_asyncio import AsyncIOMotorClient

        self.client = AsyncIOMotorClient(mongo_url)
        self.db = self.client[db_name]

    async def init(self) -> None:
        await self.db.users.create_index("email", unique=True)
        await self.db.login_attempts.create_index("identifier")
        await self.db.scheduled_jobs.create_index("job_id")
        await self.db.instagram_cache.create_index("username")

    async def close(self) -> None:
        self.client.close()

    @staticmethod
    def _normalize_user(user: Optional[dict]) -> Optional[dict]:
        if not user:
            return None
        doc = dict(user)
        doc["_id"] = str(doc["_id"])
        return doc

    async def get_user_by_email(self, email: str) -> Optional[dict]:
        user = await self.db.users.find_one({"email": email.lower()})
        return self._normalize_user(user)

    async def get_user_by_id(self, user_id: str) -> Optional[dict]:
        from bson import ObjectId

        query = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"id": user_id}
        user = await self.db.users.find_one(query)
        return self._normalize_user(user)

    async def create_user(self, user_doc: dict) -> Optional[dict]:
        doc = dict(user_doc)
        doc["email"] = doc["email"].lower()
        existing = await self.db.users.find_one({"email": doc["email"]})
        if existing:
            return None
        result = await self.db.users.insert_one(doc)
        doc["_id"] = str(result.inserted_id)
        return doc

    async def update_user_password(self, email: str, password_hash: str) -> None:
        await self.db.users.update_one(
            {"email": email.lower()},
            {"$set": {"password_hash": password_hash}},
        )

    async def get_login_attempt(self, identifier: str) -> Optional[dict]:
        return await self.db.login_attempts.find_one({"identifier": identifier}, {"_id": 0})

    async def set_login_attempt(self, identifier: str, count: int, locked_until: Optional[str] = None) -> None:
        update_doc: dict[str, Any] = {"identifier": identifier, "count": count}
        if locked_until is not None:
            update_doc["locked_until"] = locked_until
        await self.db.login_attempts.update_one(
            {"identifier": identifier},
            {"$set": update_doc},
            upsert=True,
        )

    async def clear_login_attempt(self, identifier: str) -> None:
        await self.db.login_attempts.delete_one({"identifier": identifier})

    async def save_analysis(self, doc: dict) -> None:
        await self.db.profile_analyses.insert_one(_serialize(doc))

    async def get_analysis(self, analysis_id: str) -> Optional[dict]:
        return await self.db.profile_analyses.find_one({"id": analysis_id}, {"_id": 0})

    async def list_analyses(
        self,
        cutoff_iso: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 1000,
    ) -> list[dict]:
        query: dict[str, Any] = {}
        if cutoff_iso:
            query["timestamp"] = {"$gte": cutoff_iso}
        if category and category != "all":
            query["category"] = category
        return (
            await self.db.profile_analyses.find(query, {"_id": 0})
            .sort([("timestamp", -1)])
            .limit(limit)
            .to_list(limit)
        )

    async def save_comparison(self, doc: dict) -> None:
        await self.db.comparison_analyses.insert_one(_serialize(doc))

    async def save_scheduled_job(self, job_doc: dict) -> None:
        await self.db.scheduled_jobs.insert_one(_serialize(job_doc))

    async def get_scheduled_job(self, job_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        query: dict[str, Any] = {"job_id": job_id}
        if user_id is not None:
            query["user_id"] = user_id
        return await self.db.scheduled_jobs.find_one(query, {"_id": 0})

    async def list_scheduled_jobs(self, user_id: Optional[str] = None, active_only: bool = False) -> list[dict]:
        query: dict[str, Any] = {}
        if user_id is not None:
            query["user_id"] = user_id
        if active_only:
            query["active"] = True
        return await self.db.scheduled_jobs.find(query, {"_id": 0}).to_list(100)

    async def update_scheduled_job(self, job_id: str, updates: dict) -> None:
        await self.db.scheduled_jobs.update_one({"job_id": job_id}, {"$set": updates})

    async def delete_scheduled_job(self, job_id: str, user_id: str) -> bool:
        result = await self.db.scheduled_jobs.delete_one({"job_id": job_id, "user_id": user_id})
        return result.deleted_count > 0

    async def get_ig_cache(self, username: str, cutoff_iso: str) -> Optional[dict]:
        cached = await self.db.instagram_cache.find_one(
            {"username": username, "fetched_at": {"$gte": cutoff_iso}},
            {"_id": 0},
        )
        return cached.get("data") if cached else None

    async def set_ig_cache(self, username: str, data: dict, fetched_at: str) -> None:
        await self.db.instagram_cache.update_one(
            {"username": username},
            {"$set": {"username": username, "data": data, "fetched_at": fetched_at}},
            upsert=True,
        )


class VercelBlobStore(BaseStore):
    name = "vercel_blob"

    def __init__(self, access: str = "private"):
        from vercel import blob

        self.blob = blob
        self.access = access
        self._sem = asyncio.Semaphore(10)

    async def _get_json(self, pathname: str) -> Optional[dict]:
        try:
            async with self._sem:
                result = await self.blob.get_blob(pathname, access=self.access)
            return json.loads(result.body.decode("utf-8"))
        except self.blob.BlobNotFoundError:
            return None
        except Exception as exc:
            logger.error(f"Blob read error for {pathname}: {exc}")
            return None

    async def _put_json(self, pathname: str, data: dict) -> None:
        payload = json.dumps(_serialize(data)).encode("utf-8")
        async with self._sem:
            await self.blob.put_blob(
                pathname,
                payload,
                access=self.access,
                content_type="application/json",
                allow_overwrite=True,
                add_random_suffix=False,
            )

    async def _delete(self, pathname: str) -> None:
        async with self._sem:
            await self.blob.delete_blob(pathname)

    async def _list_json(self, prefix: str, limit: int = 1000) -> list[dict]:
        paths: list[str] = []
        async for item in self.blob.query_blobs(prefix=prefix):
            paths.append(item.pathname)
            if len(paths) >= limit:
                break
        if not paths:
            return []
        docs = await asyncio.gather(*(self._get_json(p) for p in paths))
        return [d for d in docs if d is not None]

    async def get_user_by_email(self, email: str) -> Optional[dict]:
        return await self._get_json(f"users/email/{_hash_key(email.lower())}.json")

    async def get_user_by_id(self, user_id: str) -> Optional[dict]:
        return await self._get_json(f"users/id/{user_id}.json")

    async def create_user(self, user_doc: dict) -> Optional[dict]:
        email = user_doc["email"].lower()
        existing = await self.get_user_by_email(email)
        if existing:
            return None
        doc = _serialize(user_doc)
        doc["email"] = email
        user_id = doc.get("_id") or str(uuid.uuid4())
        doc["_id"] = user_id
        await asyncio.gather(
            self._put_json(f"users/email/{_hash_key(email)}.json", doc),
            self._put_json(f"users/id/{user_id}.json", doc),
        )
        return doc

    async def update_user_password(self, email: str, password_hash: str) -> None:
        email = email.lower()
        user = await self.get_user_by_email(email)
        if not user:
            return
        user["password_hash"] = password_hash
        await asyncio.gather(
            self._put_json(f"users/email/{_hash_key(email)}.json", user),
            self._put_json(f"users/id/{user['_id']}.json", user),
        )

    async def get_login_attempt(self, identifier: str) -> Optional[dict]:
        return await self._get_json(f"login_attempts/{_hash_key(identifier)}.json")

    async def set_login_attempt(self, identifier: str, count: int, locked_until: Optional[str] = None) -> None:
        doc: dict[str, Any] = {"identifier": identifier, "count": count}
        if locked_until is not None:
            doc["locked_until"] = locked_until
        await self._put_json(f"login_attempts/{_hash_key(identifier)}.json", doc)

    async def clear_login_attempt(self, identifier: str) -> None:
        await self._delete(f"login_attempts/{_hash_key(identifier)}.json")

    async def save_analysis(self, doc: dict) -> None:
        await self._put_json(f"analyses/{doc['id']}.json", doc)

    async def get_analysis(self, analysis_id: str) -> Optional[dict]:
        return await self._get_json(f"analyses/{analysis_id}.json")

    async def list_analyses(
        self,
        cutoff_iso: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 1000,
    ) -> list[dict]:
        docs = await self._list_json("analyses/", limit=limit)
        filtered = [d for d in docs if _matches_analysis_filters(d, cutoff_iso, category)]
        filtered.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        return filtered[:limit]

    async def save_comparison(self, doc: dict) -> None:
        await self._put_json(f"comparisons/{doc['id']}.json", doc)

    async def save_scheduled_job(self, job_doc: dict) -> None:
        await self._put_json(f"scheduled_jobs/{job_doc['job_id']}.json", job_doc)

    async def get_scheduled_job(self, job_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        job = await self._get_json(f"scheduled_jobs/{job_id}.json")
        if not job:
            return None
        if user_id is not None and job.get("user_id") != user_id:
            return None
        return job

    async def list_scheduled_jobs(self, user_id: Optional[str] = None, active_only: bool = False) -> list[dict]:
        jobs = await self._list_json("scheduled_jobs/", limit=100)
        if user_id is not None:
            jobs = [j for j in jobs if j.get("user_id") == user_id]
        if active_only:
            jobs = [j for j in jobs if j.get("active", True)]
        return jobs

    async def update_scheduled_job(self, job_id: str, updates: dict) -> None:
        job = await self._get_json(f"scheduled_jobs/{job_id}.json")
        if not job:
            return
        job.update(updates)
        await self._put_json(f"scheduled_jobs/{job_id}.json", job)

    async def delete_scheduled_job(self, job_id: str, user_id: str) -> bool:
        job = await self.get_scheduled_job(job_id, user_id=user_id)
        if not job:
            return False
        await self._delete(f"scheduled_jobs/{job_id}.json")
        return True

    async def get_ig_cache(self, username: str, cutoff_iso: str) -> Optional[dict]:
        cached = await self._get_json(f"ig_cache/{_hash_key(username)}.json")
        if cached and cached.get("fetched_at", "") >= cutoff_iso:
            return cached.get("data")
        return None

    async def set_ig_cache(self, username: str, data: dict, fetched_at: str) -> None:
        await self._put_json(
            f"ig_cache/{_hash_key(username)}.json",
            {"username": username, "data": data, "fetched_at": fetched_at},
        )


class MemoryStore(BaseStore):
    name = "memory"

    def __init__(self):
        self.users_by_email: dict[str, dict] = {}
        self.users_by_id: dict[str, dict] = {}
        self.login_attempts: dict[str, dict] = {}
        self.analyses: dict[str, dict] = {}
        self.comparisons: dict[str, dict] = {}
        self.scheduled_jobs: dict[str, dict] = {}
        self.ig_cache: dict[str, dict] = {}

    async def get_user_by_email(self, email: str) -> Optional[dict]:
        u = self.users_by_email.get(email.lower())
        return dict(u) if u else None

    async def get_user_by_id(self, user_id: str) -> Optional[dict]:
        u = self.users_by_id.get(user_id)
        return dict(u) if u else None

    async def create_user(self, user_doc: dict) -> Optional[dict]:
        email = user_doc["email"].lower()
        if email in self.users_by_email:
            return None
        doc = _serialize(user_doc)
        doc["email"] = email
        user_id = doc.get("_id") or str(uuid.uuid4())
        doc["_id"] = user_id
        self.users_by_email[email] = doc
        self.users_by_id[user_id] = doc
        return dict(doc)

    async def update_user_password(self, email: str, password_hash: str) -> None:
        user = self.users_by_email.get(email.lower())
        if user:
            user["password_hash"] = password_hash

    async def get_login_attempt(self, identifier: str) -> Optional[dict]:
        doc = self.login_attempts.get(identifier)
        return dict(doc) if doc else None

    async def set_login_attempt(self, identifier: str, count: int, locked_until: Optional[str] = None) -> None:
        doc: dict[str, Any] = {"identifier": identifier, "count": count}
        if locked_until is not None:
            doc["locked_until"] = locked_until
        self.login_attempts[identifier] = doc

    async def clear_login_attempt(self, identifier: str) -> None:
        self.login_attempts.pop(identifier, None)

    async def save_analysis(self, doc: dict) -> None:
        s = _serialize(doc)
        self.analyses[s["id"]] = s

    async def get_analysis(self, analysis_id: str) -> Optional[dict]:
        d = self.analyses.get(analysis_id)
        return dict(d) if d else None

    async def list_analyses(
        self,
        cutoff_iso: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 1000,
    ) -> list[dict]:
        docs = [dict(d) for d in self.analyses.values() if _matches_analysis_filters(d, cutoff_iso, category)]
        docs.sort(key=lambda x: x.get("timestamp", ""), reverse=True)
        return docs[:limit]

    async def save_comparison(self, doc: dict) -> None:
        s = _serialize(doc)
        self.comparisons[s["id"]] = s

    async def save_scheduled_job(self, job_doc: dict) -> None:
        s = _serialize(job_doc)
        self.scheduled_jobs[s["job_id"]] = s

    async def get_scheduled_job(self, job_id: str, user_id: Optional[str] = None) -> Optional[dict]:
        job = self.scheduled_jobs.get(job_id)
        if not job:
            return None
        if user_id is not None and job.get("user_id") != user_id:
            return None
        return dict(job)

    async def list_scheduled_jobs(self, user_id: Optional[str] = None, active_only: bool = False) -> list[dict]:
        jobs = [dict(j) for j in self.scheduled_jobs.values()]
        if user_id is not None:
            jobs = [j for j in jobs if j.get("user_id") == user_id]
        if active_only:
            jobs = [j for j in jobs if j.get("active", True)]
        return jobs

    async def update_scheduled_job(self, job_id: str, updates: dict) -> None:
        if job_id in self.scheduled_jobs:
            self.scheduled_jobs[job_id].update(updates)

    async def delete_scheduled_job(self, job_id: str, user_id: str) -> bool:
        job = self.scheduled_jobs.get(job_id)
        if not job or job.get("user_id") != user_id:
            return False
        del self.scheduled_jobs[job_id]
        return True

    async def get_ig_cache(self, username: str, cutoff_iso: str) -> Optional[dict]:
        cached = self.ig_cache.get(username)
        if cached and cached.get("fetched_at", "") >= cutoff_iso:
            return cached.get("data")
        return None

    async def set_ig_cache(self, username: str, data: dict, fetched_at: str) -> None:
        self.ig_cache[username] = {"username": username, "data": data, "fetched_at": fetched_at}


def create_store() -> BaseStore:
    mongo_url = os.environ.get("MONGO_URL", "").strip()
    if mongo_url:
        db_name = os.environ.get("DB_NAME", "instaai").strip() or "instaai"
        logger.info("Using MongoDB storage backend")
        return MongoStore(mongo_url, db_name)

    if os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip():
        access = os.environ.get("BLOB_ACCESS", "private").strip() or "private"
        logger.info("Using Vercel Blob storage backend (%s)", access)
        return VercelBlobStore(access=access)

    logger.warning("No MONGO_URL or BLOB_READ_WRITE_TOKEN set; using ephemeral in-memory storage")
    return MemoryStore()
