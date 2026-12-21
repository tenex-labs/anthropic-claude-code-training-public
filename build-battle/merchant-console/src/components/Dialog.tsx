"use client"

// Centered modal on the same Radix primitives as Drawer.

import * as DialogPrimitives from "@radix-ui/react-dialog"
import { RiCloseLine } from "@remixicon/react"
import * as React from "react"

import { cx, focusRing } from "@/lib/utils"

import { Button } from "./Button"

const Dialog = DialogPrimitives.Root
const DialogTrigger = DialogPrimitives.Trigger
const DialogClose = DialogPrimitives.Close

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitives.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitives.Content>
>(({ className, ...props }, forwardedRef) => (
  <DialogPrimitives.Portal>
    <DialogPrimitives.Overlay className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/30 p-4">
      <DialogPrimitives.Content
        ref={forwardedRef}
        className={cx(
          // base
          "relative flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-y-auto rounded-md border p-4 shadow-lg sm:p-6",
          // border color
          "border-gray-200 dark:border-gray-900",
          // background color
          "bg-white dark:bg-[#090E1A]",
          // transition
          "data-[state=open]:animate-slideUpAndFade",
          focusRing,
          className,
        )}
        {...props}
      />
    </DialogPrimitives.Overlay>
  </DialogPrimitives.Portal>
))
DialogContent.displayName = "DialogContent"

const DialogHeader = ({
  children,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) => (
  <div
    className="flex items-start justify-between gap-x-4 border-b border-gray-200 pb-4 dark:border-gray-900"
    {...props}
  >
    <div className={cx("mt-1 flex flex-col gap-y-1", className)}>
      {children}
    </div>
    <DialogPrimitives.Close asChild>
      <Button
        variant="ghost"
        aria-label="Close"
        className="aspect-square p-1 hover:bg-gray-100 dark:hover:bg-gray-400/10"
      >
        <RiCloseLine className="size-6" aria-hidden="true" />
      </Button>
    </DialogPrimitives.Close>
  </div>
)

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitives.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitives.Title>
>(({ className, ...props }, forwardedRef) => (
  <DialogPrimitives.Title
    ref={forwardedRef}
    className={cx(
      "text-base font-semibold text-gray-900 dark:text-gray-50",
      className,
    )}
    {...props}
  />
))
DialogTitle.displayName = "DialogTitle"

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitives.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitives.Description>
>(({ className, ...props }, forwardedRef) => (
  <DialogPrimitives.Description
    ref={forwardedRef}
    className={cx("text-gray-500 dark:text-gray-500", className)}
    {...props}
  />
))
DialogDescription.displayName = "DialogDescription"

const DialogBody = ({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) => (
  <div className={cx("py-4", className)} {...props} />
)

const DialogFooter = ({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) => (
  <div
    className={cx(
      "flex flex-col-reverse border-t border-gray-200 pt-4 sm:flex-row sm:justify-end sm:space-x-2 dark:border-gray-900",
      className,
    )}
    {...props}
  />
)

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
