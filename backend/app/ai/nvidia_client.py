from __future__ import annotations

import logging
import time
from typing import Dict, List, Optional, Tuple

from openai import AsyncOpenAI

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class NvidiaNIMClient:
    """Pooled async client for NVIDIA NIM with adaptive thinking & token usage tracking."""

    def __init__(self) -> None:
        self._client: Optional[AsyncOpenAI] = None
        self._api_key_snapshot: Optional[str] = None
        self._base_url_snapshot: Optional[str] = None

    def _get_client(self) -> AsyncOpenAI:
        settings = get_settings()
        if (
            self._client is None
            or self._api_key_snapshot != settings.NVIDIA_API_KEY
            or self._base_url_snapshot != settings.NVIDIA_BASE_URL
        ):
            self._client = AsyncOpenAI(
                api_key=settings.NVIDIA_API_KEY,
                base_url=settings.NVIDIA_BASE_URL,
                timeout=settings.NVIDIA_TIMEOUT_SECONDS,
                max_retries=settings.NVIDIA_MAX_RETRIES,
            )
            self._api_key_snapshot = settings.NVIDIA_API_KEY
            self._base_url_snapshot = settings.NVIDIA_BASE_URL
        return self._client

    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        json_mode: bool = True,
        enable_thinking: bool = False,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
    ) -> Tuple[str, str, int, Dict[str, int]]:
        """
        Execute a chat completion against NVIDIA NIM.
        Returns (content, model_used, latency_ms, usage_dict).
        """
        settings = get_settings()
        if not settings.nvidia_configured:
            raise RuntimeError("NVIDIA_API_KEY is not configured.")

        client = self._get_client()
        kwargs = {
            "model": settings.NVIDIA_MODEL,
            "messages": messages,
            "temperature": temperature if temperature is not None else settings.NVIDIA_TEMPERATURE,
            "max_tokens": max_tokens if max_tokens is not None else settings.NVIDIA_MAX_TOKENS,
            "extra_body": {"chat_template_kwargs": {"enable_thinking": enable_thinking}},
        }
        if json_mode:
            kwargs["response_format"] = {"type": "json_object"}

        started = time.perf_counter()
        try:
            completion = await client.chat.completions.create(**kwargs)
        except Exception as exc:
            err_lower = str(exc).lower()
            retried = False
            if json_mode and "response_format" in err_lower:
                logger.warning("NIM model rejected response_format; retrying without it.")
                kwargs.pop("response_format", None)
                retried = True
            if "chat_template_kwargs" in err_lower or "enable_thinking" in err_lower or "extra_body" in err_lower:
                logger.warning("NIM model rejected chat_template_kwargs; retrying without it.")
                kwargs.pop("extra_body", None)
                retried = True
            if retried:
                completion = await client.chat.completions.create(**kwargs)
            else:
                raise

        latency_ms = int((time.perf_counter() - started) * 1000)
        content = (completion.choices[0].message.content or "").strip()
        model_used = getattr(completion, "model", None) or settings.NVIDIA_MODEL

        raw_usage = getattr(completion, "usage", None)
        usage = {
            "prompt_tokens": int(getattr(raw_usage, "prompt_tokens", 0) or 0),
            "completion_tokens": int(getattr(raw_usage, "completion_tokens", 0) or 0),
            "total_tokens": int(getattr(raw_usage, "total_tokens", 0) or 0),
        }

        # Safety net: if thinking consumed the token budget and left content empty,
        # retry once in fast non-thinking mode so the user always gets a real answer.
        if not content and enable_thinking:
            logger.warning(
                "Thinking mode returned empty content (completion_tokens=%s); retrying with enable_thinking=False.",
                usage["completion_tokens"],
            )
            return await self.chat_completion(
                messages=messages,
                json_mode=json_mode,
                enable_thinking=False,
                temperature=temperature,
                max_tokens=1200,
            )

        logger.info(
            "NIM %s | thinking=%s | %dms | tokens=%d (in=%d, out=%d)",
            model_used,
            enable_thinking,
            latency_ms,
            usage["total_tokens"],
            usage["prompt_tokens"],
            usage["completion_tokens"],
        )
        return content, model_used, latency_ms, usage

    async def close(self) -> None:
        if self._client is not None:
            await self._client.close()
            self._client = None


nim_client = NvidiaNIMClient()
