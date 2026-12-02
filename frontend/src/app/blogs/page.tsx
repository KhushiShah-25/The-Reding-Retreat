"use client";

import Link from "next/link";
import BlogCard from "@/components/BlogCard";
import Loading from "@/components/loading";
import SideBar from "@/components/sidebar";
import { useAppData } from "@/context/AppContext";
import { ArrowUpRight, BookOpenText, Sparkles } from "lucide-react";
import { useEffect } from "react";

const Blogs = () => {
  const { loading, blogLoading, blogs, category, tag, searchQuery, setCategory, setTag, setSearchQuery, isAuth } = useAppData();
  const writePath = isAuth ? "/blog/new" : "/login";

  useEffect(() => {
    const requestedTag = new URLSearchParams(window.location.search).get("tag") || "";
    setTag(requestedTag);
  }, [setTag]);

  if (loading) return <Loading />;

  return (
    <div className="reader-page">
      <section className="reader-banner">
        <div className="reader-banner-copy">
          <span className="section-eyebrow"><Sparkles size={13} /> A LITTLE ROOM FOR BIG IDEAS</span>
          <h1>Find your next<br /><em>good read.</em></h1>
          <p>Wander through fresh perspectives, thoughtful notes, and stories made to stay with you.</p>
        </div>
        <div className="reader-banner-action">
          <Link href={writePath}><BookOpenText size={16} /> Start a story <ArrowUpRight size={15} /></Link>
        </div>
        <div className="reader-banner-art" aria-hidden="true">
          <span className="reader-orbit reader-orbit-one" />
          <span className="reader-orbit reader-orbit-two" />
          <div className="reader-art-back"><span>FIELD NOTE · 01</span><strong>Stillness<br /><em>is a skill.</em></strong><small>AN OPEN PAGE IN A LOUD WORLD</small></div>
          <div className="reader-art-front"><span>THE READING RETREAT · 04</span><strong>Collect<br />small things.</strong><small>OCTOBER ISSUE — 3 MIN READ</small></div>
          <span className="reader-art-seal">✳</span>
        </div>
      </section>

      <div className="reader-content-layout">
        <SideBar />
        <main className="reader-main">
          <section className="stories-section" aria-labelledby="stories-heading">
        <div className="reading-heading">
          <div>
            <h2 id="stories-heading">Fresh from the reading room</h2>
            <p>{tag ? `Stories tagged “${tag}”.` : category ? `A collection of ${category.toLowerCase()} stories.` : "New words and worlds from our community."}</p>
          </div>
          <span className="story-count">{blogLoading ? "Gathering stories…" : `${blogs?.length ?? 0} ${blogs?.length === 1 ? "story" : "stories"}`}</span>
        </div>

        {blogLoading ? (
          <Loading />
        ) : blogs && blogs.length > 0 ? (
          <div className="story-grid">
            {blogs.map((blog) => (
              <BlogCard
                key={blog.id}
                image={blog.image}
                title={blog.title}
                desc={blog.description}
                id={blog.id}
                time={blog.create_at}
                category={blog.category}
                readTime={blog.read_time_minutes}
                tags={blog.tags}
              />
            ))}
          </div>
        ) : (
          <div className="empty-stories">
            <div>
              <BookOpenText size={29} />
              <h3>{searchQuery || category || tag ? "No stories on this shelf yet" : "The first page is yours"}</h3>
              <p>{searchQuery || category || tag ? "Try another search or browse every story." : "Start the reading room with a note, an idea, or a story worth sharing."}</p>
              <div className="empty-stories-actions">
                {(searchQuery || category || tag) && (
                  <button type="button" onClick={() => { setSearchQuery(""); setCategory(""); setTag(""); window.history.replaceState(null, "", "/blogs"); }}>Clear filters</button>
                )}
                {!searchQuery && !category && <Link href={writePath}>Write the first story <ArrowUpRight size={14} /></Link>}
              </div>
            </div>
          </div>
        )}
          </section>

          {!blogLoading && !blogs?.length && !searchQuery && !category && !tag && (
            <section className="reading-prompts" aria-labelledby="reading-prompts-heading">
          <div className="reading-prompts-heading">
            <span className="section-eyebrow">A FEW WAYS IN</span>
            <h2 id="reading-prompts-heading">Give your next thought a place to land.</h2>
            <p>These are starting points, not assignments. Take one wherever your own story leads.</p>
          </div>
          <div className="reading-prompts-grid">
            <article><span>01</span><p>Write about a ritual that makes an ordinary day feel like yours.</p></article>
            <article><span>02</span><p>Tell us about a book, idea, or person you keep returning to.</p></article>
            <article><span>03</span><p>Describe a moment when you changed your mind.</p></article>
          </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
};

export default Blogs;
