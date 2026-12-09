import { Navigate, useParams } from "react-router-dom";

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();

  return <Navigate to={`/propriedades/${id}?view=desenho`} replace />;
}
