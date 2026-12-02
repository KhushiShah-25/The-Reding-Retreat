import React, { ReactNode } from "react";

interface BlogsProps {
  children: ReactNode;
}

const HomeLayout: React.FC<BlogsProps> = ({ children }) => (
  <div className="reader-layout">{children}</div>
);

export default HomeLayout;
