"use client";
import React, { startTransition, useActionState, useContext } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import CircularProgress from "@mui/joy/CircularProgress";

import { useFormik } from "formik";
import * as Yup from "yup";
import Input from "@mui/joy/Input";
import { UserContext } from "@/context/UserContext";
import { checkoutReturnPath } from "@/lib/checkoutLines";
import { trackGa4Login } from "@/lib/ga4Analytics";
import { useBackForwardRestore } from "@/lib/useBackForwardRestore";

type LoginState = { error: string; signedIn: boolean };
const INITIAL_STATE: LoginState = { error: "", signedIn: false };
const RESET = "reset";

/** Disabled while the form action runs. */
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="font-mont flex w-full justify-center rounded-md bg-parts-pass-blue px-3 py-1.5 text-sm font-semibold leading-6 text-white shadow-sm hover:bg-parts-pass-green focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:bg-gray-400"
    >
      Sign in
    </button>
  );
}

export default function LoginForm() {
  const auth = getAuth();
  const router = useRouter();
  const { user } = useContext(UserContext);

  const formik = useFormik({
    initialValues: {
      email: user?.email || "",
      password: "",
    },
    validationSchema: Yup.object().shape({
      email: Yup.string()
        .matches(
          /^(([^<>()\[\]\\.,;:\s@"]+(\.[^<>()\[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
          "Please enter a valid email",
        )
        .required("Email Address is Required"),
      password: Yup.string().required("Password is required"),
    }),
    // Submission goes through the form action below.
    onSubmit: () => {},
  });

  const [state, formAction, isPending] = useActionState(
    async (prev: LoginState, payload: FormData | typeof RESET): Promise<LoginState> => {
      if (payload === RESET) return INITIAL_STATE;
      // Same as Formik's submit: touch every field, validate, stop on errors.
      formik.setTouched({ email: true, password: true }, false);
      const errors = await formik.validateForm();
      if (Object.keys(errors).length > 0) return prev;
      try {
        const { email, password } = formik.values;
        await signInWithEmailAndPassword(auth, email, password);
        if (typeof window !== undefined) {
          trackGa4Login({ userId: user.uid, method: "email" });
          const next = new URLSearchParams(window.location.search).get("next");
          router.push(next ? checkoutReturnPath(next) : "/account");
        }
        return { error: "", signedIn: true };
      } catch (error: any) {
        let message = error.message;
        if (error.code === "auth/user-not-found") {
          message =
            "There is no account for that email, please create a new account";
        } else if (error.code === "auth/wrong-password") {
          message = "The password entered is incorrect";
        }
        console.log("login error", error);
        return { error: message, signedIn: false };
      }
    },
    INITIAL_STATE,
  );
  // Keep the spinner up after sign-in until the page changes; clear it on Back.
  useBackForwardRestore(() => startTransition(() => formAction(RESET)));
  const processing = isPending || state.signedIn;
  const loginError = state.error;
  const { values, errors, touched, handleChange, handleBlur } = formik;

  return (
        <form action={formAction} className="space-y-6">
          <div>
            <label
              htmlFor="email"
              className="font-mont block text-sm font-medium leading-6 text-gray-900"
            >
              Email address
            </label>
            <div className="mt-2">
              <Input
                className="font-mont block w-full rounded-md border-0 py-1.5 placeholder:text-gray-400 sm:text-sm sm:leading-6"
                type="email"
                name="email"
                placeholder="Email"
                onChange={handleChange}
                onBlur={handleBlur}
                value={values.email}
              />
              <div className="h-8 mt-4 font-mont">
                {errors.email && touched.email && (
                  <h4 className="font-mont ml-2 text-red-500">
                    {errors.email as string}
                  </h4>
                )}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="font-mont block text-sm font-medium leading-6 text-gray-900"
            >
              Password
            </label>
            <div className="mt-2">
              <Input
                className="font-mont block w-full rounded-md border-0 py-1.5 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 sm:text-sm sm:leading-6"
                type="password"
                name="password"
                placeholder="Password"
                onChange={handleChange}
                onBlur={handleBlur}
                value={values.password}
              />
              <div className="h-8 mt-4 font-mont">
                {errors.password && touched.password && (
                  <h4 className="font-mont ml-1 text-red-500">
                    {errors.password as string}
                  </h4>
                )}
              </div>
            </div>
          </div>
          <div>
            {!processing && <SubmitButton />}
            {processing && (
              <div className="flex justify-center items-center h-20">
                <CircularProgress size="lg" />
              </div>
            )}
            <div className="h-8 mt-1 font-mont ">
              {loginError.length > 0 && (
                <h4 className="font-mont ml-1 text-red-500">{loginError}</h4>
              )}
            </div>
          </div>
        </form>
  );
}

//TODO: FORGOT PASSWORD FLOW
