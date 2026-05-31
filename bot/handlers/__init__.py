from aiogram import Router

from .common import router as common_router
from .lessons import router as lessons_router
from .tutors import router as tutors_router

router = Router()
# common последним — ловит произвольный текст
router.include_router(lessons_router)
router.include_router(tutors_router)
router.include_router(common_router)
