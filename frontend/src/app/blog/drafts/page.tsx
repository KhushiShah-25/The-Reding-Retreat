"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import { ArrowUpRight, BookOpenText } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import Loading from "@/components/loading";
import { author_service, Blog, useAppData } from "@/context/AppContext";

export default function DraftsPage() {
  const { isAuth, loading: authLoading } = useAppData();
  const [drafts, setDrafts] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDrafts = useCallback(async () => {
    const token = Cookies.get("token");
    if (!token) {
      setDrafts([]);
      setError("Sign in to see your saved drafts.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${author_service}/api/v1/blog/drafts`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || "Could not load your drafts.");
      setDrafts(payload);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your drafts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadDrafts); }, [loadDrafts]);

  if (authLoading || loading) return <Loading />;

  return (
    <main className="reader-page saved-page">
      <div className="reading-heading">
        <div>
          <span className="section-eyebrow">YOUR WRITING DESK</span>
          <h1>Stories in progress</h1>
          <p>Keep shaping an idea, then share it when it feels ready.</p>
        </div>
        {isAuth && <Button asChild><Link href="/blog/new">Start another story <ArrowUpRight size={15} /></Link></Button>}
      </div>

      {error ? (
        <Card><CardContent className="py-8 text-sm">{error} <Link className="underline" href="/login">Sign in</Link></CardContent></Card>
      ) : drafts.length ? (
        <div className="story-grid">
          {drafts.map((draft) => (
            <Link key={draft.id} href={`/blog/edit/${draft.id}`} className="story-card-link" aria-label={`Continue ${draft.title}`}>
              <article className="story-card">
                <div className="story-image-wrap"><Image src={draft.image || "/reading-cover.svg"} alt="" width={720} height={460} unoptimized className="story-image" /><span className="story-category">Draft</span></div>
                <div className="story-body">
                  <span className="story-date">{draft.category || "An idea taking shape"}</span>
                  <h2 className="story-title">{draft.title}</h2>
                  <p className="story-description">{draft.description || "Add a few words about where this story is headed."}</p>
                  <span className="story-read-more">Continue writing <ArrowUpRight size={13} /></span>
                </div>
              </article>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="empty-stories"><CardHeader><BookOpenText size={28} /><h2>No drafts yet</h2><p>Save an unfinished story here whenever you need a little more time.</p></CardHeader><CardContent><Button asChild><Link href="/blog/new">Start a story</Link></Button></CardContent></Card>
      )}
    </main>
  );
}
