import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../components/layout/MainLayout';
import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import { ProjectList, ProjectDetail } from '../pages/Projects';
import { SubjectList, SubjectDetail } from '../pages/Subjects';
import DrugManagement from '../pages/Drugs';
import CRFManagement from '../pages/CRF';
import AdverseEventManagement from '../pages/AdverseEvents';
import ReportsCenter from '../pages/ReportsCenter';
import SystemManagement from '../pages/System';
import { useProjectStore } from '../store/useProjectStore';
import { useSubjectStore } from '../store/useSubjectStore';
import { useDrugStore } from '../store/useDrugStore';
import { useCRFStore } from '../store/useCRFStore';
import { useAEStore } from '../store/useAEStore';
import { useDashboardStore } from '../store/useDashboardStore';

const AppRouter: React.FC = () => {
  useEffect(() => {
    useProjectStore.getState().fetchProjects();
    useSubjectStore.getState().fetchSubjects();
    useDrugStore.getState().fetchDrugBatches();
    useDrugStore.getState().fetchDrugDispenses();
    useDrugStore.getState().fetchRestockRequests();
    useCRFStore.getState().fetchCRFData();
    useAEStore.getState().fetchAdverseEvents();
    useDashboardStore.getState().refresh();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/" element={<MainLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="projects" element={<ProjectList />} />
          <Route path="projects/:id" element={<ProjectDetail />} />
          <Route path="subjects" element={<SubjectList />} />
          <Route path="subjects/:id" element={<SubjectDetail />} />
          <Route path="drugs" element={<DrugManagement />} />
          <Route path="crf" element={<CRFManagement />} />
          <Route path="adverse-events" element={<AdverseEventManagement />} />
          <Route path="reports" element={<ReportsCenter />} />
          <Route path="system" element={<SystemManagement />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default AppRouter;
