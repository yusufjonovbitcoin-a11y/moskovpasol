import type { RouteObject } from "react-router-dom";
import Login from "@/pages/login/page";
import Captcha from "@/pages/captcha/page";
import Identity from "@/pages/identity/page";
import OTP from "@/pages/otp/page";
import NotFound from "@/pages/NotFound";

const routes: RouteObject[] = [
  {
    path: "/",
    element: <Login />,
  },
  {
    path: "/captcha",
    element: <Captcha />,
  },
  {
    path: "/identity",
    element: <Identity />,
  },
  {
    path: "/otp",
    element: <OTP />,
  },
  {
    path: "*",
    element: <NotFound />,
  },
];

export default routes;