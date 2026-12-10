import TargetTypeForm from "./targetType.form.tsx";
import TimingWindowsForm from "./timingWindows.form.tsx";
import {ObservationProps} from "./observationPanel.tsx";
import {Fieldset, Text, Group, Tabs} from '@mantine/core';
import {
    CalibrationObservation,
    CalibrationTargetIntendedUse, Observation, Target, TargetObservation,
    TimingWindow
} from 'src/generated/proposalToolSchemas.ts';
import { useForm, UseFormReturnType } from '@mantine/form';
import {
    useObservationResourceAddNewConstraint,
    useObservationResourceAddNewObservation,
    useObservationResourceReplaceIntendedUse,
    useObservationResourceReplaceTargets,
    useObservationResourceReplaceTechnicalGoal,
    useObservationResourceReplaceTimingWindow, useProposalResourceAddNewField
} from 'src/generated/proposalToolComponents.ts';
import {FormSubmitButton} from 'src/commonButtons/save.tsx';
import CancelButton from "src/commonButtons/cancel.tsx";
import { useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {ReactElement, SyntheticEvent, useState} from 'react';
import { TimingWindowGui, timingWindowToApi, timingWindowToGui, utcDateTime } from './timingWindowGui.tsx';
import {notifyError, notifySuccess} from "../../commonPanel/notifications.tsx";
import getErrorMessage from "../../errorHandling/getErrorMessage.tsx";
import {queryKeyProposals} from "../../queryKeyProposals.tsx";
import {err_green_str, NO_ROW_SELECTED} from "../../constants.tsx";
import {ContextualHelpButton} from "../../commonButtons/contextualHelp.tsx";

/**
 * the different types of observation.
 */
type ObservationType = 'Target' | 'Calibration' | '';

/**
 * the interface for the entire observation form.
 */
export interface ObservationFormValues {
    observationId: number | undefined,
    observationType: ObservationType,
    calibrationUse: CalibrationTargetIntendedUse | undefined,
    targetDBIds: number[],
    techGoalId: number,
    timingWindows: TimingWindowGui[],
}


/**
 * builds the observation edit panel.
 *
 * @param {ObservationProps} props the properties for observation.
 * @return {ReactElement} the react HTML for the observations edit panel.
 * @constructor
 */
export default
function ObservationEditGroup(props: ObservationProps): ReactElement {

    const { selectedProposalCode} = useParams();
    const queryClient = useQueryClient();

    const [fieldName, setFieldName] = useState<string>("");

    //mutation hooks
    const addNewConstraint =
        useObservationResourceAddNewConstraint();
    const addNewField =
        useProposalResourceAddNewField();
    const addNewObservation =
        useObservationResourceAddNewObservation();
    const replaceTargets =
        useObservationResourceReplaceTargets();
    const replaceTechnicalGoal =
        useObservationResourceReplaceTechnicalGoal();
    const replaceTimingWindow =
        useObservationResourceReplaceTimingWindow();
    const replaceCalibrationUse =
        useObservationResourceReplaceIntendedUse()

    // figures out if we have an observation.
    const newObservation = props.observation === undefined;

    // figure out the current observation type.
    let observationType : ObservationType = newObservation ? '' :
        props.observation!["@type"]
        === 'proposal:TargetObservation' ? 'Target': 'Calibration';

    // figure out the current calibration use.
    let calibrationUse : CalibrationTargetIntendedUse | undefined =
        observationType === 'Calibration' ?
        (props.observation as CalibrationObservation).intent! : undefined;

    // figure out the current timing windows, ensures that the array is
    // not undefined.
    let initialTimingWindows: TimingWindowGui[] = [];
    if (props && props.observation?.constraints?.length != undefined &&
            props.observation?.constraints?.length > 0) {
        // developer warning: currently the only type of 'constraint' we are using
        // is a 'TimingWindow' constraint but there are potentially other types of
        // constraint i.e., the 'timingWindow' may not be a 'TimingWindow' type.
        initialTimingWindows =
            props.observation?.constraints?.map<TimingWindowGui>(
                (timingWindow: TimingWindow) => timingWindowToGui(timingWindow));
    }

    let initialTargetIds : number [] = [];
    if (!newObservation) {
        props.observation?.target?.map(t => {
            initialTargetIds.push(t._id!)
        })
    }

    /**
     * builds the form for the united form.
     *
     * @type {UseFormReturnType<ObservationFormValues>} the form values
     * for the entire panel.
     */
    const form: UseFormReturnType<ObservationFormValues> =
        useForm<ObservationFormValues>({
            initialValues: {
                observationId: props.observation?._id,
                observationType: observationType,
                calibrationUse: calibrationUse,
                targetDBIds: initialTargetIds,
                techGoalId: props.observation?.technicalGoal?._id ?? NO_ROW_SELECTED,
                timingWindows: initialTimingWindows
            },

            validate: {
                targetDBIds: (value: number[] ) =>
                    (value.length == 0 ? 'Please select at least one target' : null),
                techGoalId: (value: number) =>
                    (value === NO_ROW_SELECTED ? 'Please select a technical goal' : null),
                observationType: (value: ObservationType) =>
                    (value === '' ? 'Please select the observation type' : null),
                calibrationUse: (value, values) =>
                    ((values.observationType === "Calibration" && value === undefined) ?
                        'Please select the calibration use' : null),
                timingWindows: {
                    startDate: value => utcDateTime(value, "00:00") ? null : "Enter a valid start date",
                    startTime: value => utcDateTime("2000-01-01", value) ? null : "Enter a valid start time",
                    endDate: value => utcDateTime(value, "00:00") ? null : "Enter a valid end date",
                    endTime: (value, values, path) => {
                        if (!utcDateTime("2000-01-01", value)) return "Enter a valid end time";
                        const index = Number(path.split(".")[1]);
                        const window = values.timingWindows[index];
                        const start = utcDateTime(window.startDate, window.startTime);
                        const end = utcDateTime(window.endDate, value);
                        return start && end && start > end ? "End must not be before start" : null;
                    }
                }
            },
    });


    const handleSubmit =
        form.onSubmit((values) => {
            if (newObservation) {
                //Creating new observation
                let targetList: Target[] = [];

                values.targetDBIds.map((thisTarget) => {
                    targetList.push({
                        "@type": "proposal:CelestialTarget",
                        "_id": thisTarget
                    })
                })

                //we need to persist an observation field which the new observation then references
                addNewField.mutateAsync({
                    pathParams: {
                        proposalCode: Number(selectedProposalCode)
                    },
                    body: {
                        name: fieldName,
                        "@type": "proposal:TargetField"
                    }
                }) .then( data => {
                    let baseObservation : Observation = {
                        target: targetList,
                        technicalGoal: {
                            "_id": values.techGoalId
                        },
                        field: {
                            "@type": "proposal:TargetField",
                            "_id": data._id
                        },
                        constraints: values.timingWindows.map(
                            (windowGui) => {
                                return timingWindowToApi(windowGui);
                            })
                    }

                    let targetObservation =
                        baseObservation as TargetObservation;

                    let calibrationObservation =
                        baseObservation as CalibrationObservation;


                    if (values.observationType == 'Calibration') {
                        calibrationObservation = {
                            ...calibrationObservation,
                            "@type": "proposal:CalibrationObservation",
                            intent: values.calibrationUse}
                    } else {
                        targetObservation = {
                            ...targetObservation,
                            "@type": "proposal:TargetObservation"}
                    }

                    addNewObservation.mutate({
                        pathParams: {
                            proposalCode: Number(selectedProposalCode)
                        },
                        body: values.observationType === 'Target' ?
                            targetObservation : calibrationObservation,
                    }, {
                        onSuccess: () => {
                            queryClient.invalidateQueries().then();
                            notifySuccess("Observation Added", "new observation added to proposal")
                            props.closeModal!();
                        },
                        onError: (error) =>
                            notifyError("Failed to add Observation", getErrorMessage(error)),
                    })
                })
                    .catch(error => {
                        notifyError("Cannot create Observation: Failed to add Observation Field",
                            getErrorMessage(error));
                    })
            }
            else {
                //Editing an existing observation
                values.timingWindows.map((tw, index) => {
                    if (tw.id === 0) {
                        //new timing window - add to the Observation
                        addNewConstraint.mutate({
                            pathParams: {
                                proposalCode: Number(selectedProposalCode),
                                observationId: props.observation?._id!
                            },
                            body: timingWindowToApi(tw)
                        }, {
                            onSuccess: () => {
                                queryClient.invalidateQueries({
                                    queryKey: queryKeyProposals({
                                        proposalId: Number(selectedProposalCode),
                                        childName: "observations",
                                        childId: form.getValues().observationId!
                                    }),
                                }).then(() =>
                                    notifySuccess("Timing Window Added",
                                        "new timing window added to observation")
                                );
                            } ,
                            onError: (error) =>
                                notifyError("Failed to add timing window", getErrorMessage(error)),
                        })

                    } else if (form.isDirty(`timingWindows.${index}`)){
                        //existing timing window and modified - update in Observation

                        replaceTimingWindow.mutate({
                            pathParams: {
                                proposalCode: Number(selectedProposalCode),
                                observationId: props.observation?._id!,
                                timingWindowId: tw.id
                            },
                            body: timingWindowToApi(tw)
                        }, {
                            onSuccess: () => {
                                queryClient.invalidateQueries({
                                    queryKey: queryKeyProposals({
                                        proposalId: Number(selectedProposalCode),
                                        childName: "observations",
                                        childId: form.getValues().observationId!
                                    }),
                                }).then(() =>
                                    notifySuccess("Timing Window Updated",
                                        "timing window updates saved")
                                );
                            },
                            onError: (error) =>
                                notifyError("Failed to update timing window", getErrorMessage(error)),
                        })
                    } //else do nothing
                })

                if (form.isDirty('targetDBIds')) {
                    let body: Target[] = [];

                    values.targetDBIds?.map((thisTarget) =>{
                        body.push({
                            "@type": "proposal:CelestialTarget",
                            "_id": thisTarget
                        })
                    })

                    replaceTargets.mutate({
                        pathParams: {
                            proposalCode: Number(selectedProposalCode),
                            observationId: props.observation?._id!
                        },
                        body: body
                    }, {
                        onSuccess: () => {
                            queryClient.invalidateQueries({
                                queryKey: queryKeyProposals({
                                    proposalId: Number(selectedProposalCode),
                                    childName: "observations",
                                    childId: form.getValues().observationId!
                                }),
                            }).then(() =>
                                notifySuccess("Targets updated", "new targets saved")
                            );
                        },
                        onError: (error) =>
                            notifyError("Failed to update targets", getErrorMessage(error)),
                    })
                }

                if (form.isDirty('techGoalId')) {
                    replaceTechnicalGoal.mutate({
                        pathParams: {
                            proposalCode: Number(selectedProposalCode),
                            observationId: props.observation?._id!,
                        },
                        body: {
                            "_id": form.values.techGoalId
                        }
                    }, {
                        onSuccess: () => {
                            queryClient.invalidateQueries({
                                queryKey: queryKeyProposals({
                                    proposalId: Number(selectedProposalCode),
                                    childName: "observations",
                                    childId: form.getValues().observationId!
                                }),
                            }).then(() =>
                                notifySuccess("Technical Goal Updated",
                                    "technical goal updates saved")
                            );
                        },
                        onError: (error) =>
                            notifyError("Failed to update technical goal", getErrorMessage(error)),
                    })
                }

                if (form.isDirty('calibrationUse')) {
                    replaceCalibrationUse.mutate({
                        pathParams: {
                            proposalCode: Number(selectedProposalCode),
                            observationId: props.observation?._id!
                        },
                        body: values.calibrationUse
                    }, {
                        onSuccess: () => {
                            queryClient.invalidateQueries({
                                queryKey: queryKeyProposals({
                                    proposalId: Number(selectedProposalCode),
                                    childName: "observations",
                                    childId: form.getValues().observationId!
                                }),
                            }).then(() =>
                                notifySuccess("Calibration Intended Use Updated",
                                    "calibration use saved")
                            );
                        },
                        onError: (error) =>
                            notifyError("Failed to update calibration use", getErrorMessage(error)),
                    })
                }
            }
    });

  function handleCancel(event: SyntheticEvent) {
      event.preventDefault();
      props.closeModal!();
  }

  return (
    <form onSubmit={handleSubmit}>
        <ContextualHelpButton messageId={"MaintObs"} />
        <Tabs defaultValue={'targetType'} variant={'outline'}>
            <Tabs.List>
                <Tabs.Tab value={'targetType'}>
                    Type, Target(s), & Technical Goal
                </Tabs.Tab>

                <Tabs.Tab value={'timingWindows'}>
                    Timing Windows (optional)
                </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value={'targetType'} mt={'sm'}>
                <TargetTypeForm form={form} setFieldName={setFieldName}/>
            </Tabs.Panel>

            <Tabs.Panel value={'timingWindows'}>
                <Fieldset legend={"Timing windows"}>
                    <Text ta={"center"} size={"xs"} c={err_green_str}>
                        Timing Windows are optional
                    </Text>
                    <Text ta={"center"} size={"xs"} c={"gray.6"}>
                        Timezone set to UTC
                    </Text>
                    <TimingWindowsForm form={form}/>
                </Fieldset>
            </Tabs.Panel>
        </Tabs>
        <Group justify={"flex-end"}>
            <FormSubmitButton form={form}/>
            <CancelButton
                onClickEvent={handleCancel}
                toolTipLabel={"Go back without saving"}
            />
        </Group>
    </form>
    )
}
