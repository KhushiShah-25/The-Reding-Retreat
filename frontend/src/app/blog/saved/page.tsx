"use client";
import BlogCard from "@/components/BlogCard";
import Loading from "@/components/loading";
import { useAppData } from "@/context/AppContext";
import React from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark } from "lucide-react";

const SavedBlogs = () => {
  const { savedBlogs } = useAppData();

  if (!savedBlogs) {
    return <Loading />;
  }

  const filteredBlogs = savedBlogs;

  return (
    <div className="reader-page saved-page">
      <div className="reading-heading">
        <div>
          <span className="section-eyebrow">YOUR LITTLE LIBRARY</span>
          <h2>Saved for a slower day</h2>
          <p>Stories you wanted to keep close.</p>
        </div>
        <span className="story-count">{filteredBlogs.length} {filteredBlogs.length === 1 ? "story" : "stories"}</span>
      </div>
      <div className="story-grid">
        {filteredBlogs.length > 0 ? (
          filteredBlogs.map((e) => {
            return (
              <BlogCard
                key={e.id}
                image={e.image}
                title={e.title}
                desc={e.description}
                id={e.id}
                time={e.create_at}
                category={e.category}
                readTime={e.read_time_minutes}
                tags={e.tags}
              />
            );
          })
        ) : (
          <div className="empty-stories saved-empty">
            <div>
              <Bookmark size={28} />
              <h3>Your little library is waiting.</h3>
              <p>Save a story while you wander and it will be right here.</p>
              <div className="empty-stories-actions"><Link href="/blogs">Browse stories <ArrowUpRight size={14} /></Link></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SavedBlogs;
