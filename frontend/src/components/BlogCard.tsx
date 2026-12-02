import Link from "next/link";
import Image from "next/image";
import React from "react";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import moment from "moment";

interface BlogCardProps {
  image: string;
  title: string;
  desc: string;
  id: string;
  time: string;
  category?: string;
  readTime?: number;
  tags?: string[];
}

const BlogCard: React.FC<BlogCardProps> = ({ image, title, desc, id, time, category, readTime, tags }) => {
  const date = moment(time);

  return (
    <Link href={`/blog/${id}`} className="story-card-link" aria-label={`Read ${title}`}>
      <article className="story-card">
        <div className="story-image-wrap">
          <Image
            src={image || "/reading-cover.svg"}
            alt={title}
            width={720}
            height={460}
            unoptimized
            className="story-image"
          />
          {category && <span className="story-category">{category === "Techonlogy" ? "Technology" : category}</span>}
        </div>
        <div className="story-body">
          <span className="story-date"><CalendarDays size={13} /> {date.isValid() ? date.format("MMM D, YYYY") : "A new story"}{readTime ? ` · ${readTime} min read` : ""}</span>
          <h2 className="story-title">{title}</h2>
          <p className="story-description">{desc}</p>
          {!!tags?.length && <div className="story-tags" aria-label="Story tags">{tags.slice(0, 3).map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          <div className="story-card-footer">
            <span>From the community</span>
            <span className="story-read-more">Read story <ArrowUpRight size={13} /></span>
          </div>
        </div>
      </article>
    </Link>
  );
};

export default BlogCard;
