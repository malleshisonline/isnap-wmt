import { useState }  from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { loginSchema } from '../schemas/authSchemas'
import { Eye, EyeOff, Mail, LockKeyhole } from "lucide-react";
import { Link } from 'react-router-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { getDashboardRoute } from '../utils/roleRoutes'

const LoginPage = () => {
    const [showPassword,setShowPassword]=useState(false)
    const [serverError, setServerError]=useState("")
    const navigate=useNavigate();
    // Sent by pages that finish here, for example after setting a password
    const {state}=useLocation();
    const {login}=useAuth();

    const schema=loginSchema;

    const {
        register,
        handleSubmit,reset,
        formState:{errors,isSubmitting},

    }=useForm({
        resolver:zodResolver(schema),
        defaultValues:{email:state?.email ?? "",password:""}

    })

    async function onSubmit(values) {
        setServerError("")

        try{


            const authenticatedUser=await login({
                email:values.email,
                password:values.password
            })
            reset()
            // Back to the page they asked for (for example from a bill reminder email), if it is theirs
            const wanted=state?.from?.pathname
            const own=wanted?.startsWith(`/${authenticatedUser.role.toLowerCase()}/`)
            navigate(own ? wanted : getDashboardRoute(authenticatedUser.role),{
              replace:true
            })

        }catch(error){
            setServerError(
              error.response?.data?.message ||
              error.message ||
              "Unable to log in. Please check your credentials."
            )

        }


    }
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-green-900 px-4 py-4 sm:py-6">


      {/* Green overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-lime-400/70 via-green-700/65 to-green-950/85" />

      {/* Subtle grid overlay */}
      <div
        className="absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "267px 267px",
        }}
      />

      {/* Login card */}
      <section className="relative z-10 w-full max-w-[520px] rounded-2xl bg-white px-6 py-6 shadow-2xl sm:px-9 sm:py-8">
        <div className="mx-auto w-full max-w-[440px]">
          {/* Logo */}
          <div className="mb-5 flex justify-center">
            <img
              src="/images/isnap logo.png"
              alt="iSnap — Your Business Growth Partner"
              className="h-auto w-[155px] object-contain"
            />
          </div>

          {/* Heading */}
          <header className="mb-7 text-center">
            <p className="mb-2 text-xl text-neutral-600">
              Welcome to
            </p>

            <h1 className="text-xl font-semibold leading-snug text-[#409b3e] sm:text-2xl dark:text-green-400">
              iSnap Work Management System
            </h1>
          </header>

          {state?.notice && (
            <p
              role="status"
              className="mb-4 rounded-md bg-green-50 px-3 py-2 text-center text-sm text-green-800"
            >
              {state.notice}
            </p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            {/* Email */}
            <div className="mb-4">
              <label
                htmlFor="identifier"
                className="mb-1 block text-[15px] text-neutral-700"
              >
                Email<span className="text-red-600">*</span>
              </label>

              <div className="flex h-14 items-center gap-3 rounded-md bg-[#f4f6fa] px-4 transition focus-within:ring-2 focus-within:ring-green-500">
                <Mail className="shrink-0 text-slate-500" size={21} />

                <input
                  id="email"
                  type='email'
                  autoComplete="username"
                  placeholder="Email"
                  aria-invalid={Boolean(errors.email)}
                  className="h-full w-full bg-transparent text-base text-neutral-800 outline-none placeholder:text-slate-500"
                  {...register("email")}
                />
              </div>

              {errors.email && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="mb-5">
              <label
                htmlFor="password"
                className="mb-1 block text-[15px] text-neutral-700"
              >
                Password<span className="text-red-600">*</span>
              </label>

              <div className="flex h-14 items-center gap-3 rounded-md bg-[#f4f6fa] px-4 transition focus-within:ring-2 focus-within:ring-green-500">
                <LockKeyhole
                  className="shrink-0 text-slate-500"
                  size={21}
                />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Password"
                  aria-invalid={Boolean(errors.password)}
                  className="h-full w-full bg-transparent text-base text-neutral-800 outline-none placeholder:text-slate-500"
                  {...register("password")}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="shrink-0 text-slate-500 hover:text-green-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff size={20} />
                  ) : (
                    <Eye size={20} />
                  )}
                </button>
              </div>

              {errors.password && (
                <p className="mt-1 text-sm text-red-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Forgot password */}
            <div className="mb-4 flex justify-center">
              <Link
                to="/forgot-password"
                className="py-1 text-base text-neutral-600 transition hover:text-green-700"
              >
                Forgot Password?
              </Link>
            </div>

            {/* API error */}
            {serverError && (
              <p
                role="alert"
                className="mb-4 rounded-md bg-red-50 px-3 py-2 text-center text-sm text-red-700"
              >
                {serverError}
              </p>
            )}

            {/* Submit */}
            <div className="flex justify-center">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-12 w-full max-w-[225px] items-center justify-center rounded-full bg-gradient-to-r from-[#20bd18] to-[#39a52e] px-8 text-lg font-medium text-white shadow-sm transition hover:brightness-95 focus:outline-none focus:ring-4 focus:ring-green-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "LOGGING IN..." : "LOGIN"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  )
}

export default LoginPage