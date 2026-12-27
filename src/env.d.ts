declare namespace App {
  interface Locals {
    user: {
      email: string
      name: string
      picture: string | null
      member: import("./lib/db").Member | null
      admin: boolean
    } | null
  }
}

declare namespace astroHTML.JSX {
  interface InputHTMLAttributes {
    switch?: boolean
  }
}
