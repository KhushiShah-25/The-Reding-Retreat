"use client";

import Link from "next/link";
import React, { useState } from "react";
import {
  ArrowUpRight,
  BookOpenText,
  Bookmark,
  CircleUserRound,
  FileText,
  LogIn,
  Menu,
  PenLine,
  X,
} from "lucide-react";
import { useAppData } from "@/context/AppContext";

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { loading, isAuth } = useAppData();
  const writePath = isAuth ? "/blog/new" : "/login";

  return (
    <nav className="site-nav" aria-label="Main navigation">
      <div className="site-nav-inner">
        <Link href="/" className="retreat-brand" aria-label="The Reading Retreat home">
          <span className="brand-mark"><BookOpenText size={23} strokeWidth={1.8} /></span>
          <span className="brand-copy">
            <span className="brand-name">The Reading Retreat</span>
            <span className="brand-tagline">A home for good stories</span>
          </span>
        </Link>

        <div className="nav-links">
          <Link href="/blogs" className="nav-link">Reading room</Link>
          {!loading && isAuth && (
            <Link href="/blog/drafts" className="nav-link"><FileText size={16} /> Drafts</Link>
          )}
          {!loading && isAuth && (
            <Link href="/blog/saved" className="nav-link"><Bookmark size={16} /> Saved</Link>
          )}
          {!loading && (
            isAuth ? (
              <Link href="/profile" className="nav-link nav-icon-link" aria-label="Your profile">
                <CircleUserRound size={19} />
              </Link>
            ) : (
              <Link href="/login" className="nav-link"><LogIn size={16} /> Sign in</Link>
            )
          )}
          <Link href={writePath} className="nav-link nav-link-action">
            <PenLine size={16} /> Write a story <ArrowUpRight size={15} />
          </Link>
        </div>

        <button
          className="mobile-menu-button"
          type="button"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {isOpen && (
        <div className="mobile-nav">
          <Link href="/blogs" className="nav-link" onClick={() => setIsOpen(false)}>Reading room</Link>
          {!loading && isAuth && (
            <Link href="/blog/drafts" className="nav-link" onClick={() => setIsOpen(false)}><FileText size={16} /> Drafts</Link>
          )}
          {!loading && isAuth && (
            <Link href="/blog/saved" className="nav-link" onClick={() => setIsOpen(false)}><Bookmark size={16} /> Saved stories</Link>
          )}
          {!loading && (
            <Link href={isAuth ? "/profile" : "/login"} className="nav-link" onClick={() => setIsOpen(false)}>
              {isAuth ? <CircleUserRound size={16} /> : <LogIn size={16} />}
              {isAuth ? "Your profile" : "Sign in"}
            </Link>
          )}
          <Link href={writePath} className="nav-link nav-link-action" onClick={() => setIsOpen(false)}><PenLine size={16} /> Write a story <ArrowUpRight size={15} /></Link>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
