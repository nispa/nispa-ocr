import json
import os
import time
import threading
import uuid
from dataclasses import dataclass, field, asdict
from enum import Enum
from pathlib import Path
from typing import Optional

JOBS_DIR = Path(os.getenv("JOBS_DIR", "/shared/jobs"))


class JobStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    DONE = "done"
    ERROR = "error"


@dataclass
class Job:
    id: str
    filename: str
    status: JobStatus = JobStatus.PENDING
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    pages_total: int = 0
    pages_done: int = 0
    error: Optional[str] = None

    def save(self):
        path = JOBS_DIR / self.id / "job.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(asdict(self)), encoding="utf-8")

    @classmethod
    def load(cls, job_id: str) -> Optional["Job"]:
        path = JOBS_DIR / job_id / "job.json"
        if not path.exists():
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        data["status"] = JobStatus(data["status"])
        return cls(**data)


class JobStore:
    def __init__(self):
        self._cache: dict[str, Job] = {}
        self._lock = threading.Lock()

    def create(self, filename: str) -> Job:
        job = Job(id=str(uuid.uuid4()), filename=filename)
        with self._lock:
            self._cache[job.id] = job
            job.save()
        return job

    def get(self, job_id: str) -> Optional[Job]:
        with self._lock:
            if job_id in self._cache:
                return self._cache[job_id]
            # Prova a caricare dal disco (es. dopo riavvio)
            job = Job.load(job_id)
            if job:
                self._cache[job_id] = job
            return job

    def delete(self, job_id: str):
        with self._lock:
            self._cache.pop(job_id, None)

    def update(self, job_id: str, **kwargs):
        with self._lock:
            job = self._cache.get(job_id) or Job.load(job_id)
            if job:
                for k, v in kwargs.items():
                    setattr(job, k, v)
                job.updated_at = time.time()
                self._cache[job_id] = job
                job.save()


store = JobStore()
