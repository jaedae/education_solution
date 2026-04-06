import { Link } from "react-router-dom";
import { BookOpen, User } from "lucide-react";
import { Button } from "@/components/ui/button";

const Header = () => {
  return (
    <header className="sticky top-0 z-50 border-b bg-card/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold tracking-tight text-foreground">EduScript</span>
        </Link>
        <Button variant="outline" size="sm" className="gap-2">
          <User className="h-4 w-4" />
          로그인
        </Button>
      </div>
    </header>
  );
};

export default Header;
