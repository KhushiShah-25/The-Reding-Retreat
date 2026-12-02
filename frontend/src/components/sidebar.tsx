"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Bookmark, FileText, PenLine, Search, Sparkles } from "lucide-react";
import { blogCategories, useAppData } from "@/context/AppContext";

const SideBar = () => {
  const { searchQuery, setSearchQuery, setCategory, category, isAuth } = useAppData();

  return (
    <aside className="retreat-sidebar" aria-label="Reading room filters">
      <div className="sidebar-nav-links">
        <Link href="/blogs" className="sidebar-shortcut" aria-current="page"><BookOpen size={16} /> Reading room</Link>
        {isAuth && <Link href="/blog/drafts" className="sidebar-shortcut"><FileText size={16} /> My drafts</Link>}
        {isAuth && <Link href="/blog/saved" className="sidebar-shortcut"><Bookmark size={16} /> Saved stories</Link>}
      </div>

      <p className="sidebar-label">Find something lovely</p>
      <label className="sidebar-search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          placeholder="Search stories"
          aria-label="Search stories"
        />
      </label>

      <p className="sidebar-label">Browse by mood</p>
      <div className="category-list" role="group" aria-label="Filter by category">
        <button
          className="category-button"
          data-active={category === ""}
          type="button"
          onClick={() => setCategory("")}
        >
          <span>Everything</span><span>✦</span>
        </button>
        {blogCategories.map((item) => (
          <button
            className="category-button"
            data-active={category === item}
            key={item}
            type="button"
            onClick={() => setCategory(item)}
          >
            <span>{item === "Techonlogy" ? "Technology" : item}</span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </div>

      <div className="sidebar-writing-card">
        <Sparkles size={16} className="mb-2 text-orange-200" />
        <p>A small idea can become someone’s favorite read.</p>
        <Link href={isAuth ? "/blog/new" : "/login"}>Start a story <ArrowUpRight size={14} /></Link>
      </div>
      <Link href={isAuth ? "/blog/new" : "/login"} className="sidebar-write-mobile"><PenLine size={15} /> Write</Link>
    </aside>
  );
};

export default SideBar;
