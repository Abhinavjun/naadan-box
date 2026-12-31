
const { getAdminDashboardService} = require("../services/adminDashboardService");


const getAdminDashboard = async (req, res, next) => {

    try {

        const dashboardData = await getAdminDashboardService();

      res.render("admin/dashboard", {
    admin: req.session.admin,
    ...dashboardData
});

    } catch (error) {

        next(error);

    }

};


module.exports = {
    getAdminDashboard
};
