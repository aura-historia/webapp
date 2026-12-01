import { zodResolver } from "@hookform/resolvers/zod";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button.tsx";
import { CheckboxCard } from "@/components/ui/checkbox.tsx";
import { FIELD_ERROR_CLASS, FIELD_LABEL_CLASS, Input } from "@/components/ui/field.tsx";
import {
    Form,
    FormControl,
    FormDescription,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form.tsx";
import { InlineAlert } from "@/components/ui/inline-alert.tsx";
import { MonoLabel } from "@/components/ui/mono-label.tsx";
import { Spinner } from "@/components/ui/spinner.tsx";
import { TagInput } from "@/components/ui/tag-input.tsx";
import type { SearchFilterArguments } from "@/data/internal/search/SearchFilterArguments.ts";
import { AuthFormHeader } from "@/features/authentication/components/AuthFormHeader.tsx";
import { RegistrationSteps } from "@/features/authentication/components/RegistrationSteps.tsx";
import { SkipSetupRow } from "@/features/authentication/components/SkipSetupButton.tsx";
import {
    AUTH_GHOST_BUTTON_CLASS,
    AUTH_PRIMARY_BUTTON_CLASS,
} from "@/features/authentication/lib/authStyles.ts";
import { useUserPreferences } from "@/features/preferences/hooks/useUserPreferences.tsx";
import { useCreateUserSearchFilter } from "@/features/saved-searches/api/useCreateUserSearchFilter.ts";
import { CreateSearchFilterWizard } from "@/features/saved-searches/components/CreateSearchFilterWizard.tsx";
import { SearchFilterPreviewResults } from "@/features/saved-searches/components/SearchFilterPreviewResults.tsx";

const HINT_CLASS = "text-xs leading-[1.5] text-ink-muted";
const MIN_TERM_LENGTH = 3;

function getSchema(t: (key: string) => string) {
    return z.object({
        name: z
            .string()
            .trim()
            .min(1, t("searchFilter.wizard.nameRequired"))
            .max(255, t("searchFilter.wizard.nameTooLong")),
        queryTerms: z
            .array(z.string())
            .min(1, t("searchFilter.wizard.queryRequired"))
            .refine((terms) => terms.every((term) => term.length >= MIN_TERM_LENGTH), {
                message: t("searchFilter.wizard.queryTermTooShort"),
            }),
        notifications: z.boolean(),
    });
}

type SearchFilterStepValues = z.infer<ReturnType<typeof getSchema>>;

type SearchFilterStepProps = {
    /** Continues to the next step, after saving or skipping. */
    readonly onDone: () => void;
};

/**
 * Registration step 3 (board "Step 3 · First search filter"): the wizard's name and search term
 * fields, its match preview and the notification choice. The name follows the first search term
 * until it is edited. "Add price, location and more" opens the full wizard with these values.
 */
export function SearchFilterStep({ onDone }: SearchFilterStepProps) {
    const { t } = useTranslation();
    const schema = useMemo(() => getSchema(t), [t]);
    const { preferences } = useUserPreferences();
    const { mutate: createFilter, isPending } = useCreateUserSearchFilter();
    const [nameEdited, setNameEdited] = useState(false);
    const [wizardValues, setWizardValues] = useState<{
        readonly name: string;
        readonly queryTerms: readonly string[];
        readonly notifications: boolean;
    }>();

    const form = useForm<SearchFilterStepValues>({
        resolver: zodResolver(schema),
        defaultValues: { name: "", queryTerms: [], notifications: true },
    });
    const queryTerms = form.watch("queryTerms");
    const firstTerm = queryTerms[0] ?? "";
    const { setValue, formState } = form;

    useEffect(() => {
        if (nameEdited) return;
        setValue("name", firstTerm, { shouldValidate: formState.isSubmitted });
    }, [firstTerm, nameEdited, setValue, formState.isSubmitted]);

    const search: SearchFilterArguments = {
        q: firstTerm,
        queryTerms,
        currency: preferences.currency,
    };

    const onSubmit = (values: SearchFilterStepValues) => {
        createFilter(
            {
                name: values.name,
                notifications: values.notifications,
                search: { ...search, q: values.queryTerms[0] ?? "", queryTerms: values.queryTerms },
            },
            {
                onSuccess: () => {
                    toast.success(t("searchFilter.saveSuccess"));
                    onDone();
                },
                onError: (error) => form.setError("root", { message: error.message }),
            },
        );
    };

    const openWizard = form.handleSubmit((values) =>
        setWizardValues({
            name: values.name,
            queryTerms: values.queryTerms,
            notifications: values.notifications,
        }),
    );

    return (
        <div className="flex flex-col gap-7">
            <SkipSetupRow />
            <RegistrationSteps current={3} />

            <AuthFormHeader
                eyebrow={t("auth.searchFilter.eyebrow")}
                titleKey="auth.searchFilter.title"
                lead={t("auth.searchFilter.lead")}
            />

            <Form {...form}>
                <form
                    onSubmit={form.handleSubmit(onSubmit)}
                    className="flex flex-col gap-6"
                    noValidate
                >
                    <FormField
                        control={form.control}
                        name="queryTerms"
                        render={({ field }) => (
                            <FormItem className="gap-2">
                                <FormLabel className={FIELD_LABEL_CLASS}>
                                    {t("searchFilter.saveDialog.queryLabel", {
                                        count: field.value.length,
                                    })}
                                </FormLabel>
                                <FormControl>
                                    <TagInput
                                        value={field.value}
                                        onChange={field.onChange}
                                        disabled={isPending}
                                        minLength={MIN_TERM_LENGTH}
                                        minLengthMessage={t(
                                            "searchFilter.wizard.queryTermTooShort",
                                        )}
                                        placeholder={t("searchFilter.saveDialog.queryPlaceholder")}
                                        removeTagLabel={(tag) =>
                                            t("searchFilter.saveDialog.removeQueryTerm", {
                                                term: tag,
                                            })
                                        }
                                    />
                                </FormControl>
                                <FormDescription className={HINT_CLASS}>
                                    {t("searchFilter.saveDialog.queryHint")}
                                </FormDescription>
                                <FormMessage className={FIELD_ERROR_CLASS} />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                            <FormItem className="gap-2">
                                <FormLabel className={FIELD_LABEL_CLASS}>
                                    {t("searchFilter.saveDialog.nameLabel")}
                                </FormLabel>
                                <FormControl>
                                    <Input
                                        {...field}
                                        onChange={(event) => {
                                            setNameEdited(true);
                                            field.onChange(event);
                                        }}
                                        type="text"
                                        maxLength={255}
                                        disabled={isPending}
                                        placeholder={t("searchFilter.saveDialog.namePlaceholder")}
                                        size="lg"
                                        ground="raised"
                                    />
                                </FormControl>
                                <FormDescription className={HINT_CLASS}>
                                    {t("auth.searchFilter.nameHint")}
                                </FormDescription>
                                <FormMessage className={FIELD_ERROR_CLASS} />
                            </FormItem>
                        )}
                    />

                    <Button
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => void openWizard()}
                        className="self-start"
                    >
                        <SlidersHorizontal
                            aria-hidden="true"
                            className="size-4"
                            strokeWidth={1.8}
                        />
                        {t("auth.searchFilter.moreCriteria")}
                    </Button>

                    {queryTerms.length > 0 && (
                        <section
                            aria-labelledby="onboarding-preview-heading"
                            className="flex flex-col gap-4 border-t border-line-subtle pt-5"
                        >
                            <div className="flex flex-col gap-1.5">
                                <MonoLabel
                                    as="h2"
                                    size="kicker"
                                    id="onboarding-preview-heading"
                                    className="font-normal text-ink-muted"
                                >
                                    {t("auth.searchFilter.previewTitle")}
                                </MonoLabel>
                                <p className="text-meta text-ink-secondary">
                                    {t("auth.searchFilter.previewLead")}
                                </p>
                            </div>
                            <SearchFilterPreviewResults
                                search={search}
                                emptyNote={
                                    <p className="rounded-lg bg-surface-sunken p-4 text-body-sm text-ink-secondary">
                                        {t("auth.searchFilter.previewEmpty")}
                                    </p>
                                }
                            />
                        </section>
                    )}

                    <FormField
                        control={form.control}
                        name="notifications"
                        render={({ field }) => (
                            <FormItem className="gap-0">
                                <FormControl>
                                    <CheckboxCard
                                        ground="raised"
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                        onBlur={field.onBlur}
                                        name={field.name}
                                        ref={field.ref}
                                        disabled={isPending}
                                        label={t("auth.searchFilter.notifyLabel")}
                                        description={t("auth.searchFilter.notifyDescription")}
                                    />
                                </FormControl>
                            </FormItem>
                        )}
                    />

                    {form.formState.errors.root && (
                        <InlineAlert ground="raised">
                            {form.formState.errors.root.message}
                        </InlineAlert>
                    )}

                    <div className="flex flex-col gap-2 border-t border-line-subtle pt-5">
                        <button
                            type="submit"
                            disabled={isPending}
                            className={AUTH_PRIMARY_BUTTON_CLASS}
                        >
                            {isPending && <Spinner />}
                            {t("auth.searchFilter.submit")}
                        </button>
                        <button
                            type="button"
                            onClick={onDone}
                            disabled={isPending}
                            className={AUTH_GHOST_BUTTON_CLASS}
                        >
                            {t("auth.userDetails.skip")}
                        </button>
                    </div>
                </form>
            </Form>

            <CreateSearchFilterWizard
                open={wizardValues !== undefined}
                onOpenChange={(open) => {
                    if (!open) setWizardValues(undefined);
                }}
                mode="create"
                initialValues={wizardValues}
                initialStep={2}
                onSaved={onDone}
            />
        </div>
    );
}
