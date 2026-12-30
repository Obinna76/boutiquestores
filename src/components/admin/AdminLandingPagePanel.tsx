"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Save, Trash2 } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { DashLoading } from "@/components/ui/motion";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { uploadProductImages } from "@/lib/cloudinary/upload";
import { fetchBannerImages, updateBannerImages } from "@/lib/home-banner/client";
import { MAX_BANNER_IMAGES } from "@/lib/home-banner/schema";

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] transition hover:border-brand hover:bg-[#F6FAF8] disabled:opacity-35";

/** Pictures in the landing page collection banner. Files upload to Cloudinary; nothing goes live until Save. */
export function AdminLandingPagePanel() {
  const [saved, setSaved] = useState<string[] | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState<"uploading" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchBannerImages()
      .then((list) => {
        if (!active) return;
        setSaved(list);
        setImages(list);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load the pictures.");
      });
    return () => {
      active = false;
    };
  }, []);

  const dirty = saved !== null && saved.join("\n") !== images.join("\n");
  const room = MAX_BANNER_IMAGES - images.length;

  function change(next: string[]) {
    setImages(next);
    setNotice(null);
    setError(null);
  }

  function move(index: number, delta: number) {
    const next = [...images];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    change(next);
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return;
    setNotice(null);
    if (files.length > room) {
      setError(`You can add ${room} more ${room === 1 ? "picture" : "pictures"}. The limit is ${MAX_BANNER_IMAGES}.`);
      return;
    }
    setBusy("uploading");
    setError(null);
    try {
      const uploaded = await uploadProductImages(files, "Landing page banner", "banner");
      setImages((current) => [...current, ...uploaded.map((image) => image.url)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload failed. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    setBusy("saving");
    setError(null);
    try {
      await updateBannerImages(images);
      setSaved(images);
      setNotice("Saved. The landing page now shows these pictures.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHead
        title="Landing page banner"
        subtitle={
          <>
            These pictures sit beside “Everyday pieces that move with you”. Two show at a time, and three or more slide along
            by themselves. Tall (portrait) pictures fit best. Up to {MAX_BANNER_IMAGES} pictures, 8 MB each.
          </>
        }
      />

      <section className="rounded-2xl border border-[#E9E5DC] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </p>
      )}

      {saved === null ? (
        !error && (
          <div>
            <DashLoading label="Loading pictures" rows={2} />
          </div>
        )
      ) : (
        <>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
            {images.map((url, index) => (
              <li key={url} className="rounded-2xl border border-[#E9E5DC] p-2">
                <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[#EFEDE8]">
                  <Image
                    src={optimizedImageUrl(url, 600)}
                    alt={`Banner picture ${index + 1}`}
                    fill
                    sizes="(max-width: 640px) 50vw, 240px"
                    className="object-cover"
                  />
                  <span className="absolute top-2 left-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-lime px-2 text-sm font-bold text-brand">
                    {index + 1}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0 || busy !== null}
                      aria-label={`Move picture ${index + 1} earlier`}
                      className={iconButton}
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === images.length - 1 || busy !== null}
                      aria-label={`Move picture ${index + 1} later`}
                      className={iconButton}
                    >
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => change(images.filter((u) => u !== url))}
                    disabled={busy !== null}
                    aria-label={`Remove picture ${index + 1}`}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-rose-700 transition hover:bg-rose-50 disabled:opacity-35"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}

            {room > 0 && (
              <li>
                <label
                  className={`flex h-full min-h-52 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#9FD4BF] bg-[#EFFAF5] p-4 text-center text-sm font-semibold text-[#0B5A40] focus-within:ring-2 focus-within:ring-[#0F7A56] ${
                    busy ? "opacity-60" : "cursor-pointer hover:border-brand"
                  }`}
                >
                  <ImagePlus className="h-7 w-7" aria-hidden />
                  {busy === "uploading" ? "Uploading…" : "Add pictures"}
                  <span className="text-sm font-normal text-[#5D5952]">{room} more allowed</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={busy !== null}
                    className="sr-only"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      event.target.value = "";
                      void handleFiles(files);
                    }}
                  />
                </label>
              </li>
            )}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#E9E5DC] pt-5">
            <button
              type="button"
              onClick={handleSave}
              disabled={!dirty || images.length === 0 || busy !== null}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden />
              {busy === "saving" ? "Saving…" : "Save pictures"}
            </button>
            {dirty && (
              <button
                type="button"
                onClick={() => change(saved)}
                disabled={busy !== null}
                className="h-11 rounded-full px-4 text-sm font-semibold text-[#0B5A40] transition hover:bg-[#F6FAF8]"
              >
                Undo changes
              </button>
            )}
            <p role="status" className="text-sm text-[#5D5952]">
              {images.length === 0 ? (
                "Add at least one picture."
              ) : dirty ? (
                "Not saved yet."
              ) : notice ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B5A40]">
                  <Check className="h-4 w-4" aria-hidden />
                  {notice}
                </span>
              ) : null}
            </p>
          </div>
        </>
      )}
      </section>
    </div>
  );
}
