import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { managersToOptions, setAssigneeDirectory } from "../utils/videoTaskAssignees";

export function useContentManagers() {
  const [managers, setManagers] = useState([]);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/users/content-managers")
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setManagers(list);
        setAssigneeDirectory(list);
      })
      .catch(() => {
        if (!cancelled) {
          setManagers([]);
          setAssigneeDirectory([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const options = useMemo(() => managersToOptions(managers), [managers]);
  return { managers, options };
}
