import React from "react";
import {createRoot} from "react-dom/client";
import {MantineProvider} from "@mantine/core";
import {ModalsProvider} from "@mantine/modals";
import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
import {MemoryRouter, Route, Routes} from "react-router-dom";
import ObservationEditGroup from "../../src/ProposalEditorView/observations/edit.group";
import {setFetcherApiURL} from "../../src/generated/proposalToolFetcher";
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";

setFetcherApiURL(window.location.origin);

createRoot(document.getElementById("root")!).render(
    <MantineProvider>
        <ModalsProvider>
            <QueryClientProvider client={new QueryClient({defaultOptions: {queries: {retry: false}}})}>
                <MemoryRouter initialEntries={["/proposals/1"]}>
                    <Routes>
                        <Route path="/proposals/:selectedProposalCode" element={
                            <ObservationEditGroup observation={{
                                "@type": "proposal:TargetObservation",
                                _id: 10,
                                target: [{_id: 20}],
                                technicalGoal: {_id: 30},
                                constraints: [{
                                    "@type": "proposal:TimingWindow",
                                    _id: 40,
                                    startTime: "2030-03-10T02:30:12.123456789Z",
                                    endTime: "2030-03-10T04:45:00Z",
                                    isAvoidConstraint: false,
                                    note: "original"
                                }]
                            }}/>
                        }/>
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        </ModalsProvider>
    </MantineProvider>
);
