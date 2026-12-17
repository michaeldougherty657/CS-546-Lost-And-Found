import userRoutes from "./users.js";
import nearbyRoutes from "./nearby.js";
import matchingRoutes from "./matching.js";
import searchRoutes from "./search.js";
import itemRoutes from "./items.js";
import verifyRoutes from "./verify.js";
import claimRoutes from "./claims.js";
import conversationRoutes from "./conversations.js";
import ratingRoutes from "./ratings.js";
import rewardRoutes from "./rewards.js";
import groupRoutes from "./groups.js";
import publicProfileRoutes from "./publicProfiles.js";

const constructorMethod = (app) => {
  app.get("/", (req, res) => {
    res.render("home", { title: "Lost and Found" });
  });

  app.use("/", userRoutes);
  app.use("/nearby", nearbyRoutes);
  app.use("/matching", matchingRoutes);
  app.use("/search", searchRoutes);
  app.use("/items", claimRoutes);
  app.use("/items", ratingRoutes);
  app.use("/items", itemRoutes);
  app.use("/verify", verifyRoutes);
  app.use("/conversations", conversationRoutes);
  app.use("/rewards", rewardRoutes);
  app.use("/groups", groupRoutes);
  app.use("/users", publicProfileRoutes);

  app.use((req, res) => {
    res.status(404).render("error", {
      title: "Not Found",
      error: "Page not found",
    });
  });
};

export default constructorMethod;
