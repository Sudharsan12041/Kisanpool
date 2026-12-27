import { Link } from "react-router-dom";
import { Leaf } from "lucide-react";
import { EmptyState, PageHeading } from "../components/ui";

export default function QualityGrading() {
  return <div className="page-stack">
    <PageHeading title="Quality grading" />
    <section className="panel"><EmptyState icon={Leaf} title="Photo grading is coming soon"
      description="Photo uploads will open when the grading service is available. You can list your produce now."
      action={<Link className="button button-primary" to="/farmer/add">Add produce</Link>} /></section>
  </div>;
}
