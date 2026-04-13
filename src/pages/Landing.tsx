import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Calendar, Target } from "lucide-react";
import logo from "@/assets/shesells-logo.png";
import { useAuth } from "@/contexts/AuthContext";
const Landing = () => {
  const {
    user
  } = useAuth();
  return <div className="container mx-auto px-4 py-12">
      <section className="text-center mb-24 py-0">
        <img src={logo} alt="SheSells Practice Portal" className="h-12 w-auto mx-auto mb-8" />
        <h1 className="text-5xl font-bold mb-6 text-primary">
          Practice Portal    
        </h1>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Find partners to roleplay sales calls within our community and schedule practice sessions via Calendly.  
        </p>
        <div className="gap-4 flex-col flex items-center justify-center">
          <Button size="lg" asChild>
            <Link to={user ? "/listings" : "/auth"}>Browse Listings</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to={user ? "/create-listing" : "/auth"}>Create a Listing</Link>
          </Button>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-8 mb-16 py-0 px-[7px] my-0">
        <Card>
          <CardHeader>
            <Users className="h-10 w-10 text-primary mb-2" />
            <CardTitle>Find Partners</CardTitle>
            <CardDescription>
              Browse listings from community members looking to practice specific sales scenarios
            </CardDescription>
          </CardHeader>
        </Card>
        
        <Card>
          <CardHeader>
            <Calendar className="h-10 w-10 text-primary mb-2" />
            <CardTitle>Schedule Easily</CardTitle>
            <CardDescription>
              Book practice sessions directly through Calendly - no back-and-forth messaging needed
            </CardDescription>
          </CardHeader>
        </Card>
        
        <Card>
          <CardHeader>
            <Target className="h-10 w-10 text-primary mb-2" />
            <CardTitle>Improve Skills</CardTitle>
            <CardDescription>
              Get real-world practice with cold calls, discovery calls, demos, and closing scenarios
            </CardDescription>
          </CardHeader>
        </Card>
      </section>

      
    </div>;
};
export default Landing;