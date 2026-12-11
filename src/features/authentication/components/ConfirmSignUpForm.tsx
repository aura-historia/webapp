import { Button } from "@/components/ui/button.tsx";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { confirmSignUp, resendSignUpCode, signIn } from "aws-amplify/auth";
import { Trans, useTranslation } from "react-i18next";
import { useState } from "react";
import { cn } from "@/lib/utils.ts";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { getAuthErrorMessage } from "@/features/authentication/lib/getAuthErrorMessage.ts";
import { AuthFormHeader } from "@/features/authentication/components/AuthFormHeader.tsx";
import { CODE_LENGTH, CodeInput } from "@/features/authentication/components/CodeInput.tsx";
import { RegistrationSteps } from "@/features/authentication/components/RegistrationSteps.tsx";
import { AUTH_FOOTER_CLASS, AUTH_LINK_CLASS } from "@/features/authentication/lib/authStyles.ts";
import { FIELD_ERROR_CLASS, FIELD_LABEL_CLASS } from "@/components/ui/field.tsx";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";
import { formatEmailForDisplay } from "@/lib/emailDisplay.ts";

const confirmSchema = (t: ReturnType<typeof useTranslation>["t"]) =>
    z.object({
        code: z
            .string()
            .length(CODE_LENGTH, t("validation.confirmCode.length"))
            .regex(/^\d+$/, t("validation.confirmCode.digitsOnly")),
    });

type ConfirmValues = z.infer<ReturnType<typeof confirmSchema>>;

type ConfirmSignUpFormProps = {
    readonly email: string;
    /**
     * The password from this session's sign-up or sign-in attempt, used to sign the
     * confirmed user straight in. Empty whenever the step was remounted (a reload
     * restores the pending email but deliberately never persists the password).
     */
    readonly password: string;
    /** Confirmed and signed in. */
    readonly onSuccess: () => void;
    /** Confirmed, but the session must be established by signing in manually. */
    readonly onSignInRequired: () => void;
};

export function ConfirmSignUpForm({
    email,
    password,
    onSuccess,
    onSignInRequired,
}: ConfirmSignUpFormProps) {
    const { t } = useTranslation();
    const schema = confirmSchema(t);
    const [resendStatus, setResendStatus] = useState<"idle" | "sending" | "sent">("idle");

    const form = useForm<ConfirmValues>({
        resolver: zodResolver(schema),
        defaultValues: { code: "" },
    });
    const isSubmitting = form.formState.isSubmitting;

    const handOverToSignIn = () => {
        toast.success(t("auth.confirm.confirmedSignInRequired"));
        onSignInRequired();
    };

    const onSubmit = async (data: ConfirmValues) => {
        const confirmationCode = data.code.trim();

        try {
            await confirmSignUp({ username: email, confirmationCode });
        } catch (err) {
            const message = getAuthErrorMessage(err, t);
            form.setError("root", { message });
            return;
        }

        // Confirmation spends the code, so this step can never be retried. Without a
        // password, or when signing in fails, hand over to the sign-in form rather than
        // stranding a confirmed account on a step whose code is already used.
        if (!password) {
            handOverToSignIn();
            return;
        }

        try {
            await signIn({ username: email, password });
            onSuccess();
        } catch {
            handOverToSignIn();
        }
    };

    const handleResend = async () => {
        setResendStatus("sending");
        try {
            await resendSignUpCode({ username: email });
            setResendStatus("sent");
        } catch (err) {
            const message = getAuthErrorMessage(err, t);
            form.setError("root", { message });
            setResendStatus("idle");
        }
    };

    return (
        <div className="flex flex-col gap-7">
            <RegistrationSteps current={2} />

            <AuthFormHeader
                eyebrow={t("auth.confirm.eyebrow")}
                titleKey="auth.confirm.title"
                lead={
                    <Trans
                        i18nKey="auth.confirm.subtitle"
                        values={{ email: formatEmailForDisplay(email) }}
                        components={{ email: <span className="font-medium text-ink" /> }}
                    />
                }
            />

            <Form {...form}>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="flex flex-col gap-6"
                    noValidate
                >
                    <FormField
                        control={form.control}
                        name="code"
                        render={({ field }) => (
                            <FormItem className="gap-2">
                                <FormLabel className={FIELD_LABEL_CLASS}>
                                    {t("auth.confirm.codeLabel")}
                                </FormLabel>
                                <FormControl>
                                    <CodeInput
                                        {...field}
                                        disabled={isSubmitting}
                                        onComplete={() => {
                                            form.handleSubmit(onSubmit)();
                                        }}
                                    />
                                </FormControl>
                                <FormMessage className={FIELD_ERROR_CLASS} />
                            </FormItem>
                        )}
                    />

                    {form.formState.errors.root && (
                        <InlineAlert ground="raised">
                            {form.formState.errors.root.message}
                        </InlineAlert>
                    )}

                    <Button type="submit" size="lg" pending={isSubmitting} className="w-full">
                        {t("auth.confirm.submit")}
                    </Button>
                </form>
            </Form>

            <div className={AUTH_FOOTER_CLASS}>
                <p aria-live="polite" className="flex flex-wrap items-center gap-x-1.5">
                    {t("auth.confirm.noCode")}
                    {/* One button through every state, so focus stays on it while the code is sent. */}
                    <button
                        type="button"
                        aria-disabled={resendStatus !== "idle" || undefined}
                        onClick={resendStatus === "idle" ? handleResend : undefined}
                        className={cn(
                            AUTH_LINK_CLASS,
                            resendStatus === "sending" &&
                                "cursor-default font-normal text-ink-muted no-underline hover:text-ink-muted",
                            resendStatus === "sent" &&
                                "inline-flex cursor-default items-center gap-1.5 no-underline hover:text-ink",
                        )}
                    >
                        {resendStatus === "idle" && t("auth.confirm.resend")}
                        {resendStatus === "sending" && t("auth.confirm.resendSending")}
                        {resendStatus === "sent" && (
                            <>
                                <span
                                    aria-hidden="true"
                                    className="inline-flex size-4 items-center justify-center rounded-pill bg-oxblood text-on-oxblood"
                                >
                                    <Check className="size-2.5" strokeWidth={3.4} />
                                </span>
                                {t("auth.confirm.resendSent")}
                            </>
                        )}
                    </button>
                </p>
                <p className="mt-1.5 text-meta text-ink-muted">{t("auth.confirm.hint")}</p>
            </div>
        </div>
    );
}
